import crypto from "node:crypto";
import {
  ClaimStatus,
  FriendshipSource,
  NotificationType,
  Prisma,
  PrismaClient,
  ReferralRequestStatus,
} from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { DomainError } from "@/server/services/provider.service";
import { lineMessagingService } from "@/server/services/line-messaging.service";
import type {
  PublicRequestCardDTO,
  RequestCardDTO,
} from "@/server/dto/request-card.dto";
import {
  createRequestCardSchema,
  recommendExistingForRequestSchema,
  recommendNewForRequestSchema,
  type CreateRequestCardInput,
  type RecommendExistingForRequestInput,
  type RecommendNewForRequestInput,
} from "@/lib/validators/request-card";

async function upsertBidirectionalEdge(
  tx: Prisma.TransactionClient,
  userA: string,
  userB: string
) {
  if (userA === userB) return;
  await tx.friendship.upsert({
    where: { userId_friendId: { userId: userA, friendId: userB } },
    update: {},
    create: {
      userId: userA,
      friendId: userB,
      source: FriendshipSource.REQUEST_CARD_CHAIN,
    },
  });
  await tx.friendship.upsert({
    where: { userId_friendId: { userId: userB, friendId: userA } },
    update: {},
    create: {
      userId: userB,
      friendId: userA,
      source: FriendshipSource.REQUEST_CARD_CHAIN,
    },
  });
}

export class RequestCardService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async createRequestCard(
    seekerUserId: string,
    rawInput: CreateRequestCardInput
  ): Promise<RequestCardDTO> {
    const input = createRequestCardSchema.parse(rawInput);
    const shareToken = crypto.randomBytes(12).toString("base64url");

    const created = await this.db.referralRequest.create({
      data: {
        seekerUserId,
        category: input.category,
        serviceArea: input.serviceArea,
        description: input.description,
        shareToken,
        status: ReferralRequestStatus.OPEN,
      },
      select: {
        id: true,
        category: true,
        serviceArea: true,
        description: true,
        shareToken: true,
        status: true,
        createdAt: true,
      },
    });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
      recommendations: [],
    };
  }

  async listMyRequestCards(seekerUserId: string): Promise<RequestCardDTO[]> {
    const [rows, recNotifications] = await Promise.all([
      this.db.referralRequest.findMany({
        where: { seekerUserId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          category: true,
          serviceArea: true,
          description: true,
          shareToken: true,
          status: true,
          createdAt: true,
        },
      }),
      this.db.notification.findMany({
        where: {
          userId: seekerUserId,
          type: NotificationType.REQUEST_RECOMMENDED,
        },
        orderBy: { createdAt: "desc" },
        select: { payload: true, createdAt: true },
      }),
    ]);

    const recsByRequest = new Map<
      string,
      RequestCardDTO["recommendations"]
    >();

    for (const notif of recNotifications) {
      const payload = (notif.payload ?? {}) as Record<string, unknown>;
      const reqId = typeof payload.requestId === "string" ? payload.requestId : null;
      const providerId =
        typeof payload.providerId === "string" ? payload.providerId : null;
      const providerName =
        typeof payload.providerName === "string" ? payload.providerName : null;
      const recommenderName =
        typeof payload.recommenderName === "string"
          ? payload.recommenderName
          : "熟人好友";

      if (!reqId || !providerId || !providerName) continue;
      const list = recsByRequest.get(reqId) ?? [];
      list.push({
        providerId,
        providerName,
        recommenderName,
        recommendedAt: notif.createdAt.toISOString(),
      });
      recsByRequest.set(reqId, list);
    }

    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      recommendations: recsByRequest.get(row.id) ?? [],
    }));
  }

  async closeRequestCard(
    seekerUserId: string,
    requestId: string
  ): Promise<void> {
    const existing = await this.db.referralRequest.findUnique({
      where: { id: requestId },
      select: { id: true, seekerUserId: true },
    });

    if (!existing || existing.seekerUserId !== seekerUserId) {
      throw new DomainError("FORBIDDEN", "找不到或無權限關閉此求推薦卡");
    }

    await this.db.referralRequest.update({
      where: { id: requestId },
      data: { status: ReferralRequestStatus.CLOSED },
    });
  }

  async getPublicRequestCard(
    shareToken: string,
    viewerUserId?: string | null,
    viaUserId?: string | null
  ): Promise<PublicRequestCardDTO | null> {
    const request = await this.db.referralRequest.findUnique({
      where: { shareToken },
      select: {
        id: true,
        shareToken: true,
        category: true,
        serviceArea: true,
        description: true,
        status: true,
        createdAt: true,
        seeker: {
          select: { id: true, displayName: true },
        },
      },
    });

    if (!request) return null;

    let viaUser: { id: string; displayName: string } | null = null;
    if (viaUserId && viaUserId !== request.seeker.id) {
      viaUser = await this.db.user.findUnique({
        where: { id: viaUserId },
        select: { id: true, displayName: true },
      });
    }

    return {
      id: request.id,
      shareToken: request.shareToken,
      category: request.category,
      serviceArea: request.serviceArea,
      description: request.description,
      status: request.status,
      createdAt: request.createdAt.toISOString(),
      seeker: request.seeker,
      viaUser,
      isOwner: viewerUserId === request.seeker.id,
    };
  }

  async recordForwardIntent(
    shareToken: string,
    forwarderUserId: string
  ): Promise<{ forwardPath: string }> {
    const request = await this.db.referralRequest.findUnique({
      where: { shareToken },
      select: { id: true, seekerUserId: true, status: true },
    });

    if (!request) {
      throw new DomainError("NOT_FOUND", "找不到此求推薦卡");
    }
    if (request.status === ReferralRequestStatus.CLOSED) {
      throw new DomainError("CLOSED", "此求推薦卡已結案");
    }
    if (request.seekerUserId === forwarderUserId) {
      return { forwardPath: `/r/${shareToken}` };
    }

    await this.db.$transaction(async (tx) => {
      await upsertBidirectionalEdge(tx, request.seekerUserId, forwarderUserId);
    });

    return {
      forwardPath: `/r/${shareToken}?via=${encodeURIComponent(forwarderUserId)}`,
    };
  }

  async recommendNewProviderForRequest(
    recommenderUserId: string,
    rawInput: RecommendNewForRequestInput
  ): Promise<{ providerId: string; degreeCreated: 1 | 2 }> {
    const input = recommendNewForRequestSchema.parse(rawInput);

    return this.db.$transaction(async (tx) => {
      const request = await tx.referralRequest.findUnique({
        where: { shareToken: input.shareToken },
        select: {
          id: true,
          seekerUserId: true,
          category: true,
          serviceArea: true,
          status: true,
        },
      });

      if (!request) {
        throw new DomainError("NOT_FOUND", "找不到此求推薦卡");
      }
      if (request.status === ReferralRequestStatus.CLOSED) {
        throw new DomainError("CLOSED", "此求推薦卡已結案");
      }
      if (request.seekerUserId === recommenderUserId) {
        throw new DomainError("SELF_RECOMMEND", "無法推薦給自己發起的求推薦卡");
      }

      const recommender = await tx.user.findUnique({
        where: { id: recommenderUserId },
        select: { displayName: true },
      });

      const provider = await tx.providerProfile.create({
        data: {
          name: input.name,
          phone: input.phone || null,
          lineContact: input.lineContact || null,
          categories: [request.category],
          serviceAreas: [request.serviceArea],
          claimStatus: ClaimStatus.UNCLAIMED,
          createdByUserId: recommenderUserId,
        },
        select: { id: true, name: true },
      });

      await tx.endorsement.create({
        data: {
          referrerUserId: recommenderUserId,
          providerId: provider.id,
          tier: input.tier,
          comment: input.comment,
        },
      });

      const degreeCreated = await this.connectChainEdges(
        tx,
        request.seekerUserId,
        recommenderUserId,
        input.viaUserId
      );

      if (request.status === ReferralRequestStatus.OPEN) {
        await tx.referralRequest.update({
          where: { id: request.id },
          data: { status: ReferralRequestStatus.MATCHED },
        });
      }

      await tx.notification.create({
        data: {
          userId: request.seekerUserId,
          type: NotificationType.REQUEST_RECOMMENDED,
          payload: {
            requestId: request.id,
            providerId: provider.id,
            providerName: provider.name,
            recommenderName: recommender?.displayName ?? "熟人好友",
          },
        },
      });

      void lineMessagingService
        .pushTextToUsers(
          [request.seekerUserId],
          `【ReferMatch 求推薦卡有回覆囉！】\n${recommender?.displayName ?? "熟人好友"} 推薦了「${provider.name}」給你，快打開 ReferMatch 查看並解鎖聯絡方式！`
        )
        .catch(() => {});

      return { providerId: provider.id, degreeCreated };
    });
  }

  async recommendExistingProviderForRequest(
    recommenderUserId: string,
    rawInput: RecommendExistingForRequestInput
  ): Promise<{ providerId: string; degreeCreated: 1 | 2 }> {
    const input = recommendExistingForRequestSchema.parse(rawInput);

    return this.db.$transaction(async (tx) => {
      const request = await tx.referralRequest.findUnique({
        where: { shareToken: input.shareToken },
        select: {
          id: true,
          seekerUserId: true,
          status: true,
        },
      });

      if (!request) {
        throw new DomainError("NOT_FOUND", "找不到此求推薦卡");
      }
      if (request.status === ReferralRequestStatus.CLOSED) {
        throw new DomainError("CLOSED", "此求推薦卡已結案");
      }
      if (request.seekerUserId === recommenderUserId) {
        throw new DomainError("SELF_RECOMMEND", "無法推薦給自己發起的求推薦卡");
      }

      const endorsement = await tx.endorsement.findUnique({
        where: {
          referrerUserId_providerId: {
            referrerUserId: recommenderUserId,
            providerId: input.providerId,
          },
        },
        select: {
          provider: { select: { id: true, name: true } },
          referrer: { select: { displayName: true } },
        },
      });

      if (!endorsement) {
        throw new DomainError("FORBIDDEN", "請選擇你口袋名單中的師傅");
      }

      const degreeCreated = await this.connectChainEdges(
        tx,
        request.seekerUserId,
        recommenderUserId,
        input.viaUserId
      );

      if (request.status === ReferralRequestStatus.OPEN) {
        await tx.referralRequest.update({
          where: { id: request.id },
          data: { status: ReferralRequestStatus.MATCHED },
        });
      }

      await tx.notification.create({
        data: {
          userId: request.seekerUserId,
          type: NotificationType.REQUEST_RECOMMENDED,
          payload: {
            requestId: request.id,
            providerId: endorsement.provider.id,
            providerName: endorsement.provider.name,
            recommenderName: endorsement.referrer.displayName,
          },
        },
      });

      void lineMessagingService
        .pushTextToUsers(
          [request.seekerUserId],
          `【ReferMatch 求推薦卡有回覆囉！】\n${endorsement.referrer.displayName} 推薦了「${endorsement.provider.name}」給你，快打開 ReferMatch 查看並解鎖聯絡方式！`
        )
        .catch(() => {});

      return { providerId: endorsement.provider.id, degreeCreated };
    });
  }

  private async connectChainEdges(
    tx: Prisma.TransactionClient,
    seekerUserId: string,
    recommenderUserId: string,
    viaUserId?: string
  ): Promise<1 | 2> {
    if (
      viaUserId &&
      viaUserId !== seekerUserId &&
      viaUserId !== recommenderUserId
    ) {
      const viaExists = await tx.user.findUnique({
        where: { id: viaUserId },
        select: { id: true },
      });
      if (viaExists) {
        await upsertBidirectionalEdge(tx, seekerUserId, viaUserId);
        await upsertBidirectionalEdge(tx, viaUserId, recommenderUserId);
        return 2;
      }
    }

    await upsertBidirectionalEdge(tx, seekerUserId, recommenderUserId);
    return 1;
  }
}

export const requestCardService = new RequestCardService();
