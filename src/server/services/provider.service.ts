import crypto from "node:crypto";
import { ClaimStatus, Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import type {
  ClaimPreviewDTO,
  ClaimedProviderProfileDTO,
  PocketListItemDTO,
} from "@/server/dto/provider.dto";
import {
  createProxyProviderSchema,
  updateClaimedProviderSchema,
  updateEndorsementSchema,
  updatePocketEntrySchema,
  upsertSelfExpertSchema,
  type CreateProxyProviderInput,
  type UpdateClaimedProviderInput,
  type UpdateEndorsementInput,
  type UpdatePocketEntryInput,
  type UpsertSelfExpertInput,
} from "@/lib/validators/provider";

const CLAIM_TOKEN_TTL_DAYS = 14;

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export class ProviderService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async listPocketList(userId: string): Promise<PocketListItemDTO[]> {
    const endorsements = await this.db.endorsement.findMany({
      where: { referrerUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        tier: true,
        comment: true,
        createdAt: true,
        provider: {
          select: {
            id: true,
            name: true,
            phone: true,
            lineContact: true,
            categories: true,
            serviceAreas: true,
            claimStatus: true,
            status: true,
            createdByUserId: true,
          },
        },
      },
    });

    return endorsements.map((e) => ({
      endorsementId: e.id,
      tier: e.tier,
      comment: e.comment,
      endorsedAt: e.createdAt.toISOString(),
      provider: {
        id: e.provider.id,
        name: e.provider.name,
        phone: e.provider.phone,
        lineContact: e.provider.lineContact,
        categories: e.provider.categories,
        serviceAreas: e.provider.serviceAreas,
        claimStatus: e.provider.claimStatus,
        status: e.provider.status,
        isCreatedByMe: e.provider.createdByUserId === userId,
      },
    }));
  }

  async createProxyProvider(
    userId: string,
    rawInput: CreateProxyProviderInput
  ): Promise<PocketListItemDTO & { mergedExisting: boolean }> {
    const input = createProxyProviderSchema.parse(rawInput);
    const normalizedPhone = input.phone
      ? input.phone.replace(/[^0-9+]/g, "")
      : "";
    const normalizedLine = input.lineContact
      ? input.lineContact.trim().toLowerCase()
      : "";

    const result = await this.db.$transaction(async (tx) => {
      // Deduplicate by normalized phone or case-insensitive LINE ID so endorsements stack
      const conditions: Prisma.Sql[] = [];
      if (normalizedPhone.length >= 6) {
        conditions.push(
          Prisma.sql`regexp_replace(COALESCE("phone", ''), '[^0-9+]', '', 'g') = ${normalizedPhone}`
        );
      }
      if (normalizedLine.length >= 2) {
        conditions.push(
          Prisma.sql`LOWER(COALESCE("lineContact", '')) = ${normalizedLine}`
        );
      }

      let existingProviderId: string | null = null;
      if (conditions.length > 0) {
        const matched = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT "id"
          FROM "ProviderProfile"
          WHERE ${Prisma.join(conditions, " OR ")}
          ORDER BY "createdAt" ASC
          LIMIT 1
        `);
        existingProviderId = matched[0]?.id ?? null;
      }

      let provider;
      let mergedExisting = false;

      if (existingProviderId) {
        mergedExisting = true;
        const current = await tx.providerProfile.findUniqueOrThrow({
          where: { id: existingProviderId },
          select: {
            categories: true,
            serviceAreas: true,
            phone: true,
            lineContact: true,
          },
        });

        const mergedCategories = Array.from(
          new Set([...current.categories, ...input.categories])
        );
        const mergedAreas = Array.from(
          new Set([...current.serviceAreas, ...input.serviceAreas])
        );

        provider = await tx.providerProfile.update({
          where: { id: existingProviderId },
          data: {
            categories: mergedCategories,
            serviceAreas: mergedAreas,
            phone: current.phone || input.phone || null,
            lineContact: current.lineContact || input.lineContact || null,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            lineContact: true,
            categories: true,
            serviceAreas: true,
            claimStatus: true,
            status: true,
            createdByUserId: true,
          },
        });
      } else {
        provider = await tx.providerProfile.create({
          data: {
            name: input.name,
            phone: input.phone || null,
            lineContact: input.lineContact || null,
            categories: input.categories,
            serviceAreas: input.serviceAreas,
            claimStatus: ClaimStatus.UNCLAIMED,
            createdByUserId: userId,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            lineContact: true,
            categories: true,
            serviceAreas: true,
            claimStatus: true,
            status: true,
            createdByUserId: true,
          },
        });
      }

      const endorsement = await tx.endorsement.upsert({
        where: {
          referrerUserId_providerId: {
            referrerUserId: userId,
            providerId: provider.id,
          },
        },
        update: {
          tier: input.tier,
          comment: input.comment,
        },
        create: {
          referrerUserId: userId,
          providerId: provider.id,
          tier: input.tier,
          comment: input.comment,
        },
        select: {
          id: true,
          tier: true,
          comment: true,
          createdAt: true,
        },
      });

      return { provider, endorsement, mergedExisting };
    });

    return {
      endorsementId: result.endorsement.id,
      tier: result.endorsement.tier,
      comment: result.endorsement.comment,
      endorsedAt: result.endorsement.createdAt.toISOString(),
      mergedExisting: result.mergedExisting,
      provider: {
        id: result.provider.id,
        name: result.provider.name,
        phone: result.provider.phone,
        lineContact: result.provider.lineContact,
        categories: result.provider.categories,
        serviceAreas: result.provider.serviceAreas,
        claimStatus: result.provider.claimStatus,
        status: result.provider.status,
        isCreatedByMe: result.provider.createdByUserId === userId,
      },
    };
  }

  async updateEndorsement(
    userId: string,
    rawInput: UpdateEndorsementInput
  ): Promise<void> {
    const input = updateEndorsementSchema.parse(rawInput);

    const existing = await this.db.endorsement.findUnique({
      where: { id: input.endorsementId },
      select: { id: true, referrerUserId: true },
    });

    if (!existing || existing.referrerUserId !== userId) {
      throw new DomainError("FORBIDDEN", "找不到或無權限修改此推薦紀錄");
    }

    await this.db.endorsement.update({
      where: { id: input.endorsementId },
      data: {
        tier: input.tier,
        comment: input.comment,
      },
    });
  }

  async updatePocketEntry(
    userId: string,
    rawInput: UpdatePocketEntryInput
  ): Promise<void> {
    const input = updatePocketEntrySchema.parse(rawInput);

    const existing = await this.db.endorsement.findUnique({
      where: { id: input.endorsementId },
      select: {
        id: true,
        referrerUserId: true,
        providerId: true,
        provider: {
          select: {
            claimStatus: true,
            createdByUserId: true,
          },
        },
      },
    });

    if (!existing || existing.referrerUserId !== userId) {
      throw new DomainError("FORBIDDEN", "找不到或無權限修改此推薦紀錄");
    }

    const wantsProviderUpdate =
      input.name !== undefined ||
      input.phone !== undefined ||
      input.lineContact !== undefined ||
      input.categories !== undefined ||
      input.serviceAreas !== undefined;

    const canEditProvider =
      existing.provider.claimStatus === ClaimStatus.UNCLAIMED &&
      existing.provider.createdByUserId === userId;

    if (wantsProviderUpdate && !canEditProvider) {
      throw new DomainError(
        "FORBIDDEN",
        existing.provider.claimStatus === ClaimStatus.CLAIMED
          ? "師傅已認領名片，基本資料由師傅本人維護，僅可修改推薦評語"
          : "此名片由其他熟人建立，僅可修改你的推薦評語"
      );
    }

    await this.db.$transaction(async (tx) => {
      await tx.endorsement.update({
        where: { id: input.endorsementId },
        data: {
          tier: input.tier,
          comment: input.comment,
        },
      });

      if (wantsProviderUpdate && canEditProvider) {
        await tx.providerProfile.update({
          where: { id: existing.providerId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
            ...(input.lineContact !== undefined
              ? { lineContact: input.lineContact || null }
              : {}),
            ...(input.categories !== undefined
              ? { categories: input.categories }
              : {}),
            ...(input.serviceAreas !== undefined
              ? { serviceAreas: input.serviceAreas }
              : {}),
          },
        });
      }
    });
  }

  async removeFromPocketList(
    userId: string,
    endorsementId: string
  ): Promise<void> {
    const existing = await this.db.endorsement.findUnique({
      where: { id: endorsementId },
      select: { id: true, referrerUserId: true },
    });

    if (!existing || existing.referrerUserId !== userId) {
      throw new DomainError("FORBIDDEN", "找不到或無權限移除此推薦紀錄");
    }

    await this.db.endorsement.delete({
      where: { id: endorsementId },
    });
  }

  async createClaimToken(
    userId: string,
    providerId: string
  ): Promise<{ token: string; expiresAt: string }> {
    const endorsement = await this.db.endorsement.findUnique({
      where: {
        referrerUserId_providerId: {
          referrerUserId: userId,
          providerId,
        },
      },
      select: {
        provider: {
          select: { id: true, claimStatus: true },
        },
      },
    });

    if (!endorsement) {
      throw new DomainError("FORBIDDEN", "只有推薦此師傅的用戶才能產生認領連結");
    }

    if (endorsement.provider.claimStatus === ClaimStatus.CLAIMED) {
      throw new DomainError("ALREADY_CLAIMED", "此師傅名片已被認領");
    }

    const token = crypto.randomBytes(18).toString("base64url");
    const expiresAt = new Date(
      Date.now() + CLAIM_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    const created = await this.db.providerClaimToken.create({
      data: {
        providerId,
        token,
        expiresAt,
      },
      select: { token: true, expiresAt: true },
    });

    return {
      token: created.token,
      expiresAt: created.expiresAt.toISOString(),
    };
  }

  async getClaimPreview(token: string): Promise<ClaimPreviewDTO> {
    const record = await this.db.providerClaimToken.findUnique({
      where: { token },
      select: {
        expiresAt: true,
        usedAt: true,
        provider: {
          select: {
            id: true,
            name: true,
            categories: true,
            serviceAreas: true,
            claimStatus: true,
            endorsements: {
              take: 5,
              orderBy: { createdAt: "asc" },
              select: {
                referrer: { select: { displayName: true } },
              },
            },
            _count: { select: { endorsements: true } },
          },
        },
      },
    });

    if (!record) {
      return { tokenStatus: "NOT_FOUND" };
    }

    const providerDTO = {
      id: record.provider.id,
      name: record.provider.name,
      categories: record.provider.categories,
      serviceAreas: record.provider.serviceAreas,
      claimStatus: record.provider.claimStatus,
      endorsementCount: record.provider._count.endorsements,
      referrerNames: record.provider.endorsements.map(
        (e) => e.referrer.displayName
      ),
    };

    if (record.usedAt) {
      return { tokenStatus: "USED", provider: providerDTO };
    }
    if (record.provider.claimStatus === ClaimStatus.CLAIMED) {
      return { tokenStatus: "ALREADY_CLAIMED", provider: providerDTO };
    }
    if (record.expiresAt.getTime() < Date.now()) {
      return { tokenStatus: "EXPIRED", provider: providerDTO };
    }

    return { tokenStatus: "VALID", provider: providerDTO };
  }

  async claimProviderByToken(
    userId: string,
    token: string
  ): Promise<ClaimedProviderProfileDTO> {
    return this.db.$transaction(async (tx) => {
      const record = await tx.providerClaimToken.findUnique({
        where: { token },
        select: {
          id: true,
          providerId: true,
          expiresAt: true,
          usedAt: true,
          provider: {
            select: { id: true, claimStatus: true },
          },
        },
      });

      if (!record) {
        throw new DomainError("NOT_FOUND", "認領連結無效或不存在");
      }
      if (record.usedAt) {
        throw new DomainError("USED", "此認領連結已被使用");
      }
      if (record.provider.claimStatus === ClaimStatus.CLAIMED) {
        throw new DomainError("ALREADY_CLAIMED", "此師傅名片已被其他帳號認領");
      }
      if (record.expiresAt.getTime() < Date.now()) {
        throw new DomainError("EXPIRED", "認領連結已過期，請向推薦人重新索取");
      }

      const existingOwned = await tx.providerProfile.findUnique({
        where: { claimedByUserId: userId },
        select: { id: true },
      });
      if (existingOwned) {
        throw new DomainError(
          "USER_ALREADY_CLAIMED",
          "你的帳號已認領過其他師傅名片，每個帳號限認領一張名片"
        );
      }

      await tx.providerClaimToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      const updated = await tx.providerProfile.update({
        where: { id: record.providerId },
        data: {
          claimStatus: ClaimStatus.CLAIMED,
          claimedByUserId: userId,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          lineContact: true,
          categories: true,
          serviceAreas: true,
          claimStatus: true,
          status: true,
        },
      });

      return updated;
    });
  }

  async getClaimedProvider(
    userId: string
  ): Promise<ClaimedProviderProfileDTO | null> {
    return this.db.providerProfile.findUnique({
      where: { claimedByUserId: userId },
      select: {
        id: true,
        name: true,
        phone: true,
        lineContact: true,
        categories: true,
        serviceAreas: true,
        claimStatus: true,
        status: true,
      },
    });
  }

  async updateClaimedProvider(
    userId: string,
    rawInput: UpdateClaimedProviderInput
  ): Promise<ClaimedProviderProfileDTO> {
    const input = updateClaimedProviderSchema.parse(rawInput);

    const existing = await this.db.providerProfile.findUnique({
      where: { id: input.providerId },
      select: { id: true, claimedByUserId: true },
    });

    if (!existing || existing.claimedByUserId !== userId) {
      throw new DomainError("FORBIDDEN", "你沒有權限編輯此師傅名片");
    }

    return this.db.providerProfile.update({
      where: { id: input.providerId },
      data: {
        name: input.name,
        phone: input.phone || null,
        lineContact: input.lineContact || null,
        categories: input.categories,
        serviceAreas: input.serviceAreas,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        lineContact: true,
        categories: true,
        serviceAreas: true,
        claimStatus: true,
        status: true,
      },
    });
  }
  async unclaimProvider(userId: string, providerId: string): Promise<void> {
    const existing = await this.db.providerProfile.findUnique({
      where: { id: providerId },
      select: { id: true, claimedByUserId: true },
    });

    if (!existing || existing.claimedByUserId !== userId) {
      throw new DomainError("FORBIDDEN", "你沒有權限解除此師傅名片認領");
    }

    await this.db.providerProfile.update({
      where: { id: providerId },
      data: {
        claimStatus: ClaimStatus.UNCLAIMED,
        claimedByUserId: null,
      },
    });
  }

  /**
   * Lets any user publish or update their own "Self-Expert" profile
   * so 1st/2nd-degree friends can discover them in 找專家 and they can self-pitch on 找案子.
   */
  async upsertSelfExpertProfile(
    userId: string,
    rawInput: UpsertSelfExpertInput
  ): Promise<ClaimedProviderProfileDTO> {
    const input = upsertSelfExpertSchema.parse(rawInput);

    const user = await this.db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { displayName: true },
    });

    const displayName = input.name.trim() || user.displayName;

    return this.db.providerProfile.upsert({
      where: { claimedByUserId: userId },
      update: {
        name: displayName,
        phone: input.phone || null,
        lineContact: input.lineContact || null,
        categories: input.categories,
        serviceAreas: input.serviceAreas,
        claimStatus: ClaimStatus.CLAIMED,
      },
      create: {
        name: displayName,
        phone: input.phone || null,
        lineContact: input.lineContact || null,
        categories: input.categories,
        serviceAreas: input.serviceAreas,
        claimStatus: ClaimStatus.CLAIMED,
        claimedByUserId: userId,
        createdByUserId: userId,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        lineContact: true,
        categories: true,
        serviceAreas: true,
        claimStatus: true,
        status: true,
      },
    });
  }
}

export const providerService = new ProviderService();
