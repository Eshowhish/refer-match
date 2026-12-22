import {
  EndorsementTier,
  NotificationType,
  PrismaClient,
  ProviderStatus,
  ReferralLeadStatus,
} from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { DomainError } from "@/server/services/provider.service";
import { lineMessagingService } from "@/server/services/line-messaging.service";
import {
  submitFeedbackSchema,
  type SubmitFeedbackInput,
} from "@/lib/validators/feedback";

const POINTS_PERSONALLY_HIRED = 100;
const POINTS_ACQUAINTANCE_ONLY = 30;
const POINTS_BRIDGE_CONNECTOR = 50;

const TRUST_BOOST_ON_VOUCH = 5;
const TRUST_MAX_SCORE = 200;
const TRUST_PENALTY_ON_FLAG = 40;
const AUTO_SUSPEND_SCORE_THRESHOLD = 20;
const AUTO_SUSPEND_DISTINCT_SEEKERS = 2;
const FLAG_WINDOW_DAYS = 90;

export interface RewardLedgerItemDTO {
  id: string;
  pointsDelta: number;
  reason: string;
  createdAt: string;
}

export interface SubmitFeedbackResultDTO {
  isPositive: boolean;
  totalPointsAwarded: number;
  providerAutoSuspended: boolean;
}

export class FeedbackLedgerService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async submitFeedback(
    seekerUserId: string,
    rawInput: SubmitFeedbackInput
  ): Promise<SubmitFeedbackResultDTO> {
    const input = submitFeedbackSchema.parse(rawInput);

    return this.db.$transaction(async (tx) => {
      const lead = await tx.referralLead.findUnique({
        where: { passCode: input.passCode },
        select: {
          id: true,
          seekerUserId: true,
          providerId: true,
          connectorChainUserIds: true,
          status: true,
          feedback: { select: { id: true } },
          seeker: { select: { displayName: true } },
          provider: {
            select: {
              id: true,
              name: true,
              hiddenTrustScore: true,
              status: true,
            },
          },
        },
      });

      if (!lead) {
        throw new DomainError("NOT_FOUND", "找不到此熟人引薦憑證");
      }
      if (lead.seekerUserId !== seekerUserId) {
        throw new DomainError("FORBIDDEN", "只有解鎖此憑證本人可以送出完工回饋");
      }
      if (lead.feedback) {
        throw new DomainError("ALREADY_SUBMITTED", "此引薦憑證已送出過完工回饋");
      }

      // Mark lead completed
      await tx.referralLead.update({
        where: { id: lead.id },
        data: { status: ReferralLeadStatus.COMPLETED },
      });

      // Record feedback (never expose privateFlagReason publicly)
      await tx.feedback.create({
        data: {
          leadId: lead.id,
          isPositive: input.isPositive,
          publicComment: input.isPositive ? input.publicComment! : null,
          privateFlagReason: input.isPositive ? null : input.privateFlagReason!,
        },
      });

      if (input.isPositive) {
        // Track A: Public Vouch + Boost Trust + Atomic Points Ledger
        await tx.endorsement.upsert({
          where: {
            referrerUserId_providerId: {
              referrerUserId: seekerUserId,
              providerId: lead.providerId,
            },
          },
          update: {
            tier: EndorsementTier.PERSONALLY_HIRED,
            comment: input.publicComment!,
          },
          create: {
            referrerUserId: seekerUserId,
            providerId: lead.providerId,
            tier: EndorsementTier.PERSONALLY_HIRED,
            comment: input.publicComment!,
          },
        });

        const boostedScore = Math.min(
          lead.provider.hiddenTrustScore + TRUST_BOOST_ON_VOUCH,
          TRUST_MAX_SCORE
        );
        await tx.providerProfile.update({
          where: { id: lead.providerId },
          data: { hiddenTrustScore: boostedScore },
        });

        // Credit Thank-You Coffee Points to intermediary chain atomically & idempotently
        const uniqueConnectors = Array.from(
          new Set(
            lead.connectorChainUserIds.filter((id) => id !== seekerUserId)
          )
        );

        const connectorEndorsements =
          uniqueConnectors.length > 0
            ? await tx.endorsement.findMany({
                where: {
                  providerId: lead.providerId,
                  referrerUserId: { in: uniqueConnectors },
                },
                select: { referrerUserId: true, tier: true },
              })
            : [];

        const endorsementTierMap = new Map(
          connectorEndorsements.map((e) => [e.referrerUserId, e.tier])
        );

        let totalPointsAwarded = 0;

        for (const connectorId of uniqueConnectors) {
          const idempotencyKey = `complete:${lead.id}:${connectorId}`;
          const existingLedger = await tx.rewardLedger.findUnique({
            where: { idempotencyKey },
            select: { id: true },
          });
          if (existingLedger) continue;

          const directTier = endorsementTierMap.get(connectorId);
          let pointsDelta = POINTS_BRIDGE_CONNECTOR;
          let reason = `感謝引薦「${lead.provider.name}」給 ${lead.seeker.displayName} 並順利完工`;

          if (directTier === EndorsementTier.PERSONALLY_HIRED) {
            pointsDelta = POINTS_PERSONALLY_HIRED;
            reason = `親自雇用口碑推薦「${lead.provider.name}」給 ${lead.seeker.displayName} 順利完工`;
          } else if (directTier === EndorsementTier.ACQUAINTANCE_ONLY) {
            pointsDelta = POINTS_ACQUAINTANCE_ONLY;
            reason = `熟識推薦「${lead.provider.name}」給 ${lead.seeker.displayName} 順利完工`;
          }

          await tx.rewardLedger.create({
            data: {
              userId: connectorId,
              leadId: lead.id,
              pointsDelta,
              reason,
              idempotencyKey,
            },
          });

          await tx.user.update({
            where: { id: connectorId },
            data: { pointsBalance: { increment: pointsDelta } },
          });

          await tx.notification.create({
            data: {
              userId: connectorId,
              type: NotificationType.POINTS_CREDITED,
              payload: {
                leadId: lead.id,
                pointsDelta,
                reason,
              },
            },
          });

          void lineMessagingService
            .pushTextToUsers(
              [connectorId],
              `【ReferMatch 感謝咖啡金入帳】\n🎉 你獲得了 +${pointsDelta} 點感謝咖啡金！\n原因：${reason}`
            )
            .catch(() => {});

          totalPointsAwarded += pointsDelta;
        }

        return {
          isPositive: true,
          totalPointsAwarded,
          providerAutoSuspended: false,
        };
      }

      // Track B: Private Quality Flag (Silent Demotion & Auto-Suspension, zero notifications)
      const nextScore = Math.max(
        0,
        lead.provider.hiddenTrustScore - TRUST_PENALTY_ON_FLAG
      );

      const windowStart = new Date(
        Date.now() - FLAG_WINDOW_DAYS * 24 * 60 * 60 * 1000
      );
      const recentFlags = await tx.feedback.findMany({
        where: {
          isPositive: false,
          createdAt: { gte: windowStart },
          lead: { providerId: lead.providerId },
        },
        select: {
          lead: { select: { seekerUserId: true } },
        },
      });

      const distinctFlagSeekers = new Set(
        recentFlags.map((f) => f.lead.seekerUserId)
      ).size;

      const shouldSuspend =
        nextScore <= AUTO_SUSPEND_SCORE_THRESHOLD ||
        distinctFlagSeekers >= AUTO_SUSPEND_DISTINCT_SEEKERS;

      await tx.providerProfile.update({
        where: { id: lead.providerId },
        data: {
          hiddenTrustScore: nextScore,
          status: shouldSuspend
            ? ProviderStatus.SUSPENDED
            : lead.provider.status,
        },
      });

      return {
        isPositive: false,
        totalPointsAwarded: 0,
        providerAutoSuspended: shouldSuspend,
      };
    });
  }

  async listRewardLedger(
    userId: string,
    limit = 20
  ): Promise<RewardLedgerItemDTO[]> {
    const rows = await this.db.rewardLedger.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        pointsDelta: true,
        reason: true,
        createdAt: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      pointsDelta: row.pointsDelta,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}

export const feedbackLedgerService = new FeedbackLedgerService();
