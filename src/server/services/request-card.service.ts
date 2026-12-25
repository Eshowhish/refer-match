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
  NetworkJobDTO,
  PublicRequestCardDTO,
  RequestCardDTO,
} from "@/server/dto/request-card.dto";
import {
  createRequestCardSchema,
  recommendExistingForRequestSchema,
  recommendNewForRequestSchema,
  selfPitchForRequestSchema,
  type CreateRequestCardInput,
  type RecommendExistingForRequestInput,
  type RecommendNewForRequestInput,
  type SelfPitchForRequestInput,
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

  /**
   * Lists open/matched jobs posted by 1st- and 2nd-degree friends for the "找案子" feed.
   */
  async listNetworkJobs(
    viewerUserId: string,
    limit = 30
  ): Promise<NetworkJobDTO[]> {
    interface RawJobRow {
      id: string;
      shareToken: string;
      category: string;
      serviceArea: string;
      description: string;
      status: ReferralRequestStatus;
      createdAt: Date;
      seekerId: string;
      seekerName: string;
      degree: number;
      viaFriendName: string | null;
    }

    const rows = await this.db.$queryRaw<RawJobRow[]>(Prisma.sql`
      WITH
        deg1_peers AS (
          SELECT
            f1."friendId" AS "peerId",
            1::int AS degree,
            NULL::text AS "viaFriendName"
          FROM "Friendship" f1
          WHERE f1."userId" = ${viewerUserId}
        ),
        deg2_peers AS (
          SELECT
            f2."friendId" AS "peerId",
            2::int AS degree,
            u1."displayName" AS "viaFriendName"
          FROM "Friendship" f1
          INNER JOIN "Friendship" f2 ON f2."userId" = f1."friendId"
          INNER JOIN "User" u1 ON u1."id" = f1."friendId"
          WHERE f1."userId" = ${viewerUserId}
            AND f2."friendId" <> ${viewerUserId}
            AND NOT EXISTS (
              SELECT 1 FROM "Friendship" fx
              WHERE fx."userId" = ${viewerUserId} AND fx."friendId" = f2."friendId"
            )
        ),
        all_peers AS (
          SELECT * FROM deg1_peers
          UNION ALL
          SELECT * FROM deg2_peers
        ),
        dedup_peers AS (
          SELECT
            ap.*,
            ROW_NUMBER() OVER (PARTITION BY ap."peerId" ORDER BY ap.degree ASC) AS rn
          FROM all_peers ap
        )
      SELECT
        r."id",
        r."shareToken",
        r."category",
        r."serviceArea",
        r."description",
        r."status"::text AS "status",
        r."createdAt",
        u."id" AS "seekerId",
        u."displayName" AS "seekerName",
        dp.degree,
        dp."viaFriendName"
      FROM dedup_peers dp
      INNER JOIN "ReferralRequest" r ON r."seekerUserId" = dp."peerId"
      INNER JOIN "User" u ON u."id" = r."seekerUserId"
      WHERE dp.rn = 1
        AND r."status" IN ('OPEN', 'MATCHED')
      ORDER BY dp.degree ASC, r."createdAt" DESC
      LIMIT ${limit}
    `);

    return rows.map((row) => ({
      id: row.id,
      shareToken: row.shareToken,
      category: row.category,
      serviceArea: row.serviceArea,
      description: row.description,
      status: row.status,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : String(row.createdAt),
      seekerId: row.seekerId,
      seekerName: row.seekerName,
      degree: row.degree === 1 ? 1 : 2,
      viaFriendName: row.viaFriendName ?? null,
    }));
  }

  /**
   * Lets a user self-pitch ("毛遂自薦") on a network job using their own expert profile.
   */
  async selfPitchForRequest(
    expertUserId: string,
    rawInput: SelfPitchForRequestInput
  ): Promise<{ providerId: string }> {
    const input = selfPitchForRequestSchema.parse(rawInput);

    let pushInfo: {
      seekerUserId: string;
      expertName: string;
      pitch: string;
    } | null = null;

    const result = await this.db.$transaction(async (tx) => {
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
        throw new DomainError("NOT_FOUND", "找不到此需求案子");
      }
      if (request.status === ReferralRequestStatus.CLOSED) {
        throw new DomainError("CLOSED", "此需求案子已結案");
      }
      if (request.seekerUserId === expertUserId) {
        throw new DomainError("SELF_PITCH", "無法對自己發出的需求毛遂自薦");
      }

      const expertUser = await tx.user.findUniqueOrThrow({
        where: { id: expertUserId },
        select: { displayName: true },
      });

      const existingProfile = await tx.providerProfile.findUnique({
        where: { claimedByUserId: expertUserId },
        select: {
          id: true,
          name: true,
          phone: true,
          lineContact: true,
          categories: true,
          serviceAreas: true,
        },
      });

      const phone = input.phone || existingProfile?.phone || "";
      const lineContact = input.lineContact || existingProfile?.lineContact || "";
      if (!phone && !lineContact) {
        throw new DomainError(
          "CONTACT_REQUIRED",
          "請先填寫電話或 LINE ID，方便案主聯絡你"
        );
      }

      const mergedCategories = Array.from(
        new Set([...(existingProfile?.categories ?? []), request.category])
      );
      const mergedAreas = Array.from(
        new Set([...(existingProfile?.serviceAreas ?? []), request.serviceArea])
      );

      const provider = existingProfile
        ? await tx.providerProfile.update({
            where: { id: existingProfile.id },
            data: {
              phone: phone || null,
              lineContact: lineContact || null,
              categories: mergedCategories,
              serviceAreas: mergedAreas,
            },
            select: { id: true, name: true },
          })
        : await tx.providerProfile.create({
            data: {
              name: expertUser.displayName,
              phone: phone || null,
              lineContact: lineContact || null,
              categories: mergedCategories,
              serviceAreas: mergedAreas,
              claimStatus: ClaimStatus.CLAIMED,
              claimedByUserId: expertUserId,
              createdByUserId: expertUserId,
            },
            select: { id: true, name: true },
          });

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
            recommenderName: `${expertUser.displayName}（毛遂自薦：${input.pitch}）`,
          },
        },
      });

      pushInfo = {
        seekerUserId: request.seekerUserId,
        expertName: expertUser.displayName,
        pitch: input.pitch,
      };

      return { providerId: provider.id };
    });

    if (pushInfo) {
      const info = pushInfo as {
        seekerUserId: string;
        expertName: string;
        pitch: string;
      };
      void lineMessagingService
        .pushTextToUsers(
          [info.seekerUserId],
          `【ReferMatch 毛遂自薦】\n熟人 ${info.expertName} 表示可以協助你的需求：「${info.pitch}」，快打開 ReferMatch 查看聯絡方式！`
        )
        .catch(() => {});
    }

    return result;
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
