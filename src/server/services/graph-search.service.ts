import { ClaimStatus, EndorsementTier, Prisma, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import {
  NATIONWIDE_AREAS,
  SERVICE_CATEGORIES,
  extractCityFromArea,
} from "@/lib/taxonomy";
import type { ProviderSearchResultDTO } from "@/server/dto/search.dto";

export interface SearchProvidersInput {
  seekerUserId: string;
  category?: string;
  serviceArea?: string;
  keyword?: string;
  limit?: number;
}

interface RawSearchRow {
  id: string;
  name: string;
  categories: string[];
  serviceAreas: string[];
  claimStatus: ClaimStatus;
  hasPhone: boolean;
  hasLineContact: boolean;
  degree: number;
  tier: EndorsementTier;
  comment: string;
  connectorIds: string[];
  connectorNames: string[];
  networkEndorsementCount: number;
  isSelfExpert: boolean;
  unlockedPassCode: string | null;
}

export class GraphSearchService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async searchTrustedNetwork(
    input: SearchProvidersInput
  ): Promise<ProviderSearchResultDTO[]> {
    const { seekerUserId } = input;
    const category = input.category?.trim() || undefined;
    const serviceArea = input.serviceArea?.trim() || undefined;
    const keyword = input.keyword?.trim() || undefined;
    const limit = Math.min(Math.max(input.limit ?? 30, 1), 100);

    const categoryFilter = category
      ? Prisma.sql`AND ${category} = ANY(p."categories")`
      : Prisma.empty;

    let areaFilter = Prisma.empty;
    if (serviceArea) {
      const city = extractCityFromArea(serviceArea);
      if (city && serviceArea === `${city}全區`) {
        const prefix = `${city}%`;
        areaFilter = Prisma.sql`AND (p."serviceAreas" && ${[...NATIONWIDE_AREAS]}::text[] OR EXISTS (SELECT 1 FROM unnest(p."serviceAreas") AS a WHERE a LIKE ${prefix}))`;
      } else {
        const matchAreas = city
          ? [serviceArea, `${city}全區`, ...NATIONWIDE_AREAS]
          : [serviceArea, ...NATIONWIDE_AREAS];
        areaFilter = Prisma.sql`AND p."serviceAreas" && ${matchAreas}::text[]`;
      }
    }

    const matchingPresetCategoryIds = keyword
      ? SERVICE_CATEGORIES.filter(
          (c) =>
            c.label.toLowerCase().includes(keyword.toLowerCase()) ||
            c.description.toLowerCase().includes(keyword.toLowerCase()) ||
            c.id.toLowerCase().includes(keyword.toLowerCase())
        ).map((c) => c.id)
      : [];

    const keywordFilter = keyword
      ? matchingPresetCategoryIds.length > 0
        ? Prisma.sql`AND (p."name" ILIKE ${`%${keyword}%`} OR p."categories" && ${matchingPresetCategoryIds}::text[] OR EXISTS (SELECT 1 FROM unnest(p."categories") AS cat WHERE cat ILIKE ${`%${keyword}%`}))`
        : Prisma.sql`AND (p."name" ILIKE ${`%${keyword}%`} OR EXISTS (SELECT 1 FROM unnest(p."categories") AS cat WHERE cat ILIKE ${`%${keyword}%`}))`
      : Prisma.empty;

    const rows = await this.db.$queryRaw<RawSearchRow[]>(Prisma.sql`
      WITH
        self_edge AS (
          SELECT
            p."id" AS "providerId",
            0::int AS degree,
            'PERSONALLY_HIRED'::text AS tier,
            ''::text AS "comment",
            p."createdAt" AS "endorsedAt",
            ARRAY[u."id"] AS "connectorIds",
            ARRAY[u."displayName"] AS "connectorNames",
            true AS "isSelfExpert"
          FROM "ProviderProfile" p
          INNER JOIN "User" u ON u."id" = p."claimedByUserId"
          WHERE p."claimedByUserId" = ${seekerUserId}
          UNION ALL
          SELECT
            e."providerId",
            0::int AS degree,
            e."tier"::text AS tier,
            e."comment",
            e."createdAt" AS "endorsedAt",
            ARRAY[u."id"] AS "connectorIds",
            ARRAY[u."displayName"] AS "connectorNames",
            false AS "isSelfExpert"
          FROM "Endorsement" e
          INNER JOIN "User" u ON u."id" = e."referrerUserId"
          WHERE e."referrerUserId" = ${seekerUserId}
        ),
        deg1_edges AS (
          SELECT
            e."providerId",
            1::int AS degree,
            e."tier"::text AS tier,
            e."comment",
            e."createdAt" AS "endorsedAt",
            ARRAY[u1."id"] AS "connectorIds",
            ARRAY[u1."displayName"] AS "connectorNames",
            false AS "isSelfExpert"
          FROM "Friendship" f1
          INNER JOIN "Endorsement" e ON e."referrerUserId" = f1."friendId"
          INNER JOIN "User" u1 ON u1."id" = f1."friendId"
          WHERE f1."userId" = ${seekerUserId}
          UNION ALL
          SELECT
            p."id" AS "providerId",
            1::int AS degree,
            'PERSONALLY_HIRED'::text AS tier,
            ''::text AS "comment",
            p."createdAt" AS "endorsedAt",
            ARRAY[u1."id"] AS "connectorIds",
            ARRAY[u1."displayName"] AS "connectorNames",
            true AS "isSelfExpert"
          FROM "Friendship" f1
          INNER JOIN "ProviderProfile" p ON p."claimedByUserId" = f1."friendId"
          INNER JOIN "User" u1 ON u1."id" = f1."friendId"
          WHERE f1."userId" = ${seekerUserId}
        ),
        deg2_edges AS (
          SELECT
            e."providerId",
            2::int AS degree,
            e."tier"::text AS tier,
            e."comment",
            e."createdAt" AS "endorsedAt",
            ARRAY[u1."id", u2."id"] AS "connectorIds",
            ARRAY[u1."displayName", u2."displayName"] AS "connectorNames",
            false AS "isSelfExpert"
          FROM "Friendship" f1
          INNER JOIN "Friendship" f2 ON f2."userId" = f1."friendId"
          INNER JOIN "Endorsement" e ON e."referrerUserId" = f2."friendId"
          INNER JOIN "User" u1 ON u1."id" = f1."friendId"
          INNER JOIN "User" u2 ON u2."id" = f2."friendId"
          WHERE f1."userId" = ${seekerUserId}
            AND f2."friendId" <> ${seekerUserId}
            AND NOT EXISTS (
              SELECT 1 FROM "Friendship" fx
              WHERE fx."userId" = ${seekerUserId} AND fx."friendId" = f2."friendId"
            )
          UNION ALL
          SELECT
            p."id" AS "providerId",
            2::int AS degree,
            'PERSONALLY_HIRED'::text AS tier,
            ''::text AS "comment",
            p."createdAt" AS "endorsedAt",
            ARRAY[u1."id", u2."id"] AS "connectorIds",
            ARRAY[u1."displayName", u2."displayName"] AS "connectorNames",
            true AS "isSelfExpert"
          FROM "Friendship" f1
          INNER JOIN "Friendship" f2 ON f2."userId" = f1."friendId"
          INNER JOIN "ProviderProfile" p ON p."claimedByUserId" = f2."friendId"
          INNER JOIN "User" u1 ON u1."id" = f1."friendId"
          INNER JOIN "User" u2 ON u2."id" = f2."friendId"
          WHERE f1."userId" = ${seekerUserId}
            AND f2."friendId" <> ${seekerUserId}
            AND NOT EXISTS (
              SELECT 1 FROM "Friendship" fx
              WHERE fx."userId" = ${seekerUserId} AND fx."friendId" = f2."friendId"
            )
        ),
        all_edges AS (
          SELECT * FROM self_edge
          UNION ALL
          SELECT * FROM deg1_edges
          UNION ALL
          SELECT * FROM deg2_edges
        ),
        ranked_edges AS (
          SELECT
            ae.*,
            COUNT(*) OVER (PARTITION BY ae."providerId")::int AS "networkEndorsementCount",
            ROW_NUMBER() OVER (
              PARTITION BY ae."providerId"
              ORDER BY
                ae.degree ASC,
                CASE WHEN ae.tier = 'PERSONALLY_HIRED' THEN 1 ELSE 2 END ASC,
                ae."endorsedAt" DESC
            ) AS rn
          FROM all_edges ae
        )
      SELECT
        p."id",
        p."name",
        p."categories",
        p."serviceAreas",
        p."claimStatus"::text AS "claimStatus",
        (p."phone" IS NOT NULL AND p."phone" <> '') AS "hasPhone",
        (p."lineContact" IS NOT NULL AND p."lineContact" <> '') AS "hasLineContact",
        re.degree,
        re.tier,
        re."comment",
        re."connectorIds",
        re."connectorNames",
        re."networkEndorsementCount",
        re."isSelfExpert",
        (
          SELECT rl."passCode"
          FROM "ReferralLead" rl
          WHERE rl."seekerUserId" = ${seekerUserId}
            AND rl."providerId" = p."id"
            AND rl."status" <> 'CANCELLED'
          ORDER BY rl."createdAt" DESC
          LIMIT 1
        ) AS "unlockedPassCode"
      FROM ranked_edges re
      INNER JOIN "ProviderProfile" p ON p."id" = re."providerId"
      WHERE re.rn = 1
        AND p."status" = 'ACTIVE'
        ${categoryFilter}
        ${areaFilter}
        ${keywordFilter}
      ORDER BY
        re.degree ASC,
        CASE WHEN re.tier = 'PERSONALLY_HIRED' THEN 1 ELSE 2 END ASC,
        p."hiddenTrustScore" DESC,
        re."networkEndorsementCount" DESC,
        p."createdAt" DESC
      LIMIT ${limit}
    `);

    return rows.map((row) => ({
      providerId: row.id,
      name: row.name,
      categories: row.categories,
      serviceAreas: row.serviceAreas,
      claimStatus: row.claimStatus,
      hasPhone: Boolean(row.hasPhone),
      hasLineContact: Boolean(row.hasLineContact),
      degree: row.degree === 0 ? 0 : row.degree === 1 ? 1 : 2,
      tier: row.tier,
      comment: row.comment,
      connectorIds: row.connectorIds,
      connectorNames: row.connectorNames,
      networkEndorsementCount: row.networkEndorsementCount,
      isSelfExpert: Boolean(row.isSelfExpert),
      isMe: row.degree === 0 && Boolean(row.isSelfExpert),
      isUnlockedByMe: Boolean(row.unlockedPassCode),
      unlockedPassCode: row.unlockedPassCode ?? null,
    }));
  }
}

export const graphSearchService = new GraphSearchService();
