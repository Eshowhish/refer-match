import crypto from "node:crypto";
import {
  NotificationType,
  PrismaClient,
  ReferralLeadStatus,
} from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { DomainError } from "@/server/services/provider.service";
import { GraphSearchService } from "@/server/services/graph-search.service";
import { lineMessagingService } from "@/server/services/line-messaging.service";
import type {
  ReferralPassDTO,
  UnlockedPassSummaryDTO,
} from "@/server/dto/pass.dto";

const PASS_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generatePassCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = "RM-";
  for (let i = 0; i < 6; i++) {
    code += PASS_ALPHABET[bytes[i]! % PASS_ALPHABET.length];
  }
  return code;
}

export function buildTrustBannerText(connectorNames: string[]): string {
  if (connectorNames.length >= 2) {
    return `由【${connectorNames[1]}】背書推薦・經好友【${connectorNames[0]}】引薦`;
  }
  if (connectorNames.length === 1) {
    return `由好友【${connectorNames[0]}】親自背書推薦`;
  }
  return "ReferMatch 熟人信任引薦";
}

export function buildCopyablePassMessage(params: {
  providerName: string;
  seekerName: string;
  connectorNames: string[];
  passCode: string;
  hasDirectContact?: boolean;
}): string {
  const banner = buildTrustBannerText(params.connectorNames);
  if (params.hasDirectContact === false) {
    const firstConnector = params.connectorNames[0] ?? "朋友";
    return `${firstConnector} 你好！我在 ReferMatch 看到熟人推薦的「${params.providerName}」（引薦編號：${params.passCode}）。\n因為上面沒有直接聯絡方式，方便幫我牽線介紹或傳一下聯絡資訊嗎？謝謝你！`;
  }
  return `${params.providerName} 您好，我是 ${params.seekerName}！\n我是透過 ReferMatch 熟人推薦找到您的（${banner}）。\n這是我的熟人引薦憑證編號：${params.passCode}\n想請問您近期方便安排服務嗎？謝謝您！`;
}

export class UnlockPassService {
  private readonly graphSearch: GraphSearchService;

  constructor(
    private readonly db: PrismaClient = defaultPrisma,
    private readonly dailyLimitOverride?: number
  ) {
    this.graphSearch = new GraphSearchService(db);
  }

  private getDailyLimit(): number {
    if (this.dailyLimitOverride !== undefined) {
      return this.dailyLimitOverride;
    }
    const parsed = Number(process.env.DAILY_UNLOCK_LIMIT ?? 5);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 5;
  }

  async unlockProvider(
    seekerUserId: string,
    providerId: string,
    requestId?: string
  ): Promise<{ passCode: string; reused: boolean }> {
    // 1. Verify seeker actually has a 1st- or 2nd-degree path to this ACTIVE provider
    const trustedMatches = await this.graphSearch.searchTrustedNetwork({
      seekerUserId,
      limit: 100,
    });
    const match = trustedMatches.find((m) => m.providerId === providerId);
    if (!match) {
      throw new DomainError(
        "OUT_OF_NETWORK",
        "此師傅不在你的一度或二度熟人名單內，無法解鎖聯絡方式"
      );
    }

    const dailyLimit = this.getDailyLimit();

    // 2. Transactional quota check + pass generation + connector notifications
    let pushContext: {
      connectorIds: string[];
      seekerName: string;
      providerName: string;
      passCode: string;
    } | null = null;

    const txResult = await this.db.$transaction(async (tx) => {
      // Prevent concurrent race conditions on daily unlock quota per user
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${seekerUserId}))`;

      // Idempotent reuse: if already unlocked and not cancelled, return existing pass without consuming quota
      const existing = await tx.referralLead.findFirst({
        where: {
          seekerUserId,
          providerId,
          status: { not: ReferralLeadStatus.CANCELLED },
        },
        orderBy: { createdAt: "desc" },
        select: { passCode: true },
      });

      if (existing) {
        return { passCode: existing.passCode, reused: true };
      }

      // Enforce 24-hour rolling unlock quota
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentCount = await tx.referralLead.count({
        where: {
          seekerUserId,
          createdAt: { gte: since },
        },
      });

      if (recentCount >= dailyLimit) {
        throw new DomainError(
          "QUOTA_EXCEEDED",
          `今日解鎖已達上限（每日最多 ${dailyLimit} 次），為保護師傅隱私請明日再試`
        );
      }

      const seeker = await tx.user.findUnique({
        where: { id: seekerUserId },
        select: { displayName: true },
      });

      const passCode = generatePassCode();

      const lead = await tx.referralLead.create({
        data: {
          passCode,
          seekerUserId,
          providerId,
          connectorChainUserIds: match.connectorIds,
          requestId: requestId ?? null,
          status: ReferralLeadStatus.UNLOCKED,
        },
        select: { id: true, passCode: true },
      });

      // Notify every intermediary in the connector chain
      if (match.connectorIds.length > 0) {
        const seekerName = seeker?.displayName ?? "熟人好友";
        await tx.notification.createMany({
          data: match.connectorIds.map((connectorUserId) => ({
            userId: connectorUserId,
            type: NotificationType.PASS_UNLOCKED,
            payload: {
              leadId: lead.id,
              passCode: lead.passCode,
              seekerName,
              providerName: match.name,
              degree: match.degree,
            },
          })),
        });
        pushContext = {
          connectorIds: match.connectorIds,
          seekerName,
          providerName: match.name,
          passCode: lead.passCode,
        };
      }

      return { passCode: lead.passCode, reused: false };
    });

    if (pushContext) {
      const ctx = pushContext as {
        connectorIds: string[];
        seekerName: string;
        providerName: string;
        passCode: string;
      };
      const hasDirectContact = match.hasPhone || match.hasLineContact;
      const pushMessage = hasDirectContact
        ? `【ReferMatch 熟人引薦通知】\n${ctx.seekerName} 透過你的推薦解鎖了「${ctx.providerName}」（憑證編號：${ctx.passCode}）。\n待對方完工給好評後，系統將自動發放感謝咖啡金點數給你！`
        : `【ReferMatch 熟人牽線請求】\n${ctx.seekerName} 想透過你認識「${ctx.providerName}」（憑證編號：${ctx.passCode}）。\n因為名片尚未填寫電話或 LINE ID，請協助幫他們拉群或轉傳聯絡資訊！`;
      void lineMessagingService
        .pushTextToUsers(ctx.connectorIds, pushMessage)
        .catch(() => {});
    }

    return txResult;
  }

  async getPassByCode(
    passCode: string,
    viewerUserId?: string | null
  ): Promise<ReferralPassDTO | null> {
    const lead = await this.db.referralLead.findUnique({
      where: { passCode },
      select: {
        id: true,
        passCode: true,
        status: true,
        connectorChainUserIds: true,
        createdAt: true,
        seeker: {
          select: { id: true, displayName: true },
        },
        provider: {
          select: {
            id: true,
            name: true,
            categories: true,
            serviceAreas: true,
            phone: true,
            lineContact: true,
          },
        },
        feedback: {
          select: { id: true },
        },
      },
    });

    if (!lead) return null;

    const connectors =
      lead.connectorChainUserIds.length > 0
        ? await this.db.user.findMany({
            where: { id: { in: lead.connectorChainUserIds } },
            select: { id: true, displayName: true },
          })
        : [];

    const nameMap = new Map(connectors.map((u) => [u.id, u.displayName]));
    const connectorNames = lead.connectorChainUserIds.map(
      (id) => nameMap.get(id) ?? "熟人好友"
    );

    const isSeekerViewer = viewerUserId === lead.seeker.id;
    const hasDirectContact = Boolean(
      lead.provider.phone || lead.provider.lineContact
    );
    const trustBannerText = buildTrustBannerText(connectorNames);
    const copyableMessage = buildCopyablePassMessage({
      providerName: lead.provider.name,
      seekerName: lead.seeker.displayName,
      connectorNames,
      passCode: lead.passCode,
      hasDirectContact,
    });

    return {
      leadId: lead.id,
      passCode: lead.passCode,
      status: lead.status,
      createdAt: lead.createdAt.toISOString(),
      seeker: lead.seeker,
      provider: {
        id: lead.provider.id,
        name: lead.provider.name,
        categories: lead.provider.categories,
        serviceAreas: lead.provider.serviceAreas,
        // Strictly expose contact info ONLY to the seeker who unlocked this pass
        phone: isSeekerViewer ? lead.provider.phone : null,
        lineContact: isSeekerViewer ? lead.provider.lineContact : null,
      },
      connectorNames,
      trustBannerText,
      copyableMessage,
      isSeekerViewer,
      hasFeedback: Boolean(lead.feedback),
    };
  }

  async listMyUnlockedPasses(
    seekerUserId: string
  ): Promise<UnlockedPassSummaryDTO[]> {
    const leads = await this.db.referralLead.findMany({
      where: {
        seekerUserId,
        status: { not: ReferralLeadStatus.CANCELLED },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        passCode: true,
        status: true,
        connectorChainUserIds: true,
        createdAt: true,
        provider: { select: { name: true } },
        feedback: { select: { id: true } },
      },
    });

    const allConnectorIds = Array.from(
      new Set(leads.flatMap((l) => l.connectorChainUserIds))
    );
    const users =
      allConnectorIds.length > 0
        ? await this.db.user.findMany({
            where: { id: { in: allConnectorIds } },
            select: { id: true, displayName: true },
          })
        : [];
    const nameMap = new Map(users.map((u) => [u.id, u.displayName]));

    return leads.map((lead) => ({
      leadId: lead.id,
      passCode: lead.passCode,
      status: lead.status,
      providerName: lead.provider.name,
      connectorNames: lead.connectorChainUserIds.map(
        (id) => nameMap.get(id) ?? "熟人好友"
      ),
      createdAt: lead.createdAt.toISOString(),
      hasFeedback: Boolean(lead.feedback),
    }));
  }
}

export const unlockPassService = new UnlockPassService();
