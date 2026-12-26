import { describe, it, expect, afterAll } from "vitest";
import {
  EndorsementTier,
  FriendshipSource,
  PrismaClient,
  ProviderStatus,
} from "@prisma/client";
import { GraphSearchService } from "@/server/services/graph-search.service";
import { FriendshipService } from "@/server/services/friendship.service";
import { DomainError } from "@/server/services/provider.service";

const prisma = new PrismaClient();
const searchService = new GraphSearchService(prisma);
const friendshipService = new FriendshipService(prisma);

const createdProviderIds: string[] = [];
const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdProviderIds.length > 0) {
    await prisma.providerProfile.deleteMany({
      where: { id: { in: createdProviderIds } },
    });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("M3 Social Graph & 1st/2nd-Degree Search", () => {
  it("returns 1st & 2nd-degree matches, excludes 3rd-degree, and strips private fields", async () => {
    const results = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
    });

    const names = results.map((r) => r.name);
    expect(names).toContain("陳師傅 - 竹北水電");
    expect(names).toContain("林師傅冷氣清洗");
    expect(names).not.toContain("王阿姨居家細清"); // 3rd-degree excluded

    const deg1 = results.find((r) => r.name === "陳師傅 - 竹北水電");
    const deg2 = results.find((r) => r.name === "林師傅冷氣清洗");

    expect(deg1?.degree).toBe(1);
    expect(deg1?.connectorNames).toEqual(["阿華"]);
    expect(deg2?.degree).toBe(2);
    expect(deg2?.connectorNames).toEqual(["阿華", "小美"]);

    // Degree 1 must rank before Degree 2
    expect(results.indexOf(deg1!)).toBeLessThan(results.indexOf(deg2!));

    // Strict privacy check: no phone, lineContact, or hiddenTrustScore
    for (const item of results) {
      expect("phone" in item).toBe(false);
      expect("lineContact" in item).toBe(false);
      expect("hiddenTrustScore" in item).toBe(false);
    }
    expect(deg1?.hasPhone).toBe(true);
    expect(deg2?.hasPhone).toBe(true);
  });

  it("filters by category, serviceArea, and keyword", async () => {
    const acOnly = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      category: "ac_appliance",
      serviceArea: "新竹市北區",
    });
    expect(acOnly).toHaveLength(1);
    expect(acOnly[0]?.name).toBe("林師傅冷氣清洗");

    const keywordOnly = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      keyword: "陳師傅",
    });
    expect(keywordOnly).toHaveLength(1);
    expect(keywordOnly[0]?.name).toBe("陳師傅 - 竹北水電");
  });

  it("ranks by tier and hiddenTrustScore, and excludes SUSPENDED providers", async () => {
    const [lowTierProv, highScoreProv, suspendedProv] = await Promise.all([
      prisma.providerProfile.create({
        data: {
          name: "測試水電A-僅認識",
          phone: "0900-000-001",
          categories: ["plumbing_electrical"],
          serviceAreas: ["台北市信義區"],
          hiddenTrustScore: 150,
          status: ProviderStatus.ACTIVE,
        },
      }),
      prisma.providerProfile.create({
        data: {
          name: "測試水電B-親自雇用高分",
          phone: "0900-000-002",
          categories: ["plumbing_electrical"],
          serviceAreas: ["台北市信義區"],
          hiddenTrustScore: 120,
          status: ProviderStatus.ACTIVE,
        },
      }),
      prisma.providerProfile.create({
        data: {
          name: "測試水電C-已停權",
          phone: "0900-000-003",
          categories: ["plumbing_electrical"],
          serviceAreas: ["台北市信義區"],
          hiddenTrustScore: 200,
          status: ProviderStatus.SUSPENDED,
        },
      }),
    ]);

    createdProviderIds.push(lowTierProv.id, highScoreProv.id, suspendedProv.id);

    await prisma.endorsement.createMany({
      data: [
        {
          referrerUserId: "user_hua",
          providerId: lowTierProv.id,
          tier: EndorsementTier.ACQUAINTANCE_ONLY,
          comment: "朋友介紹認識",
        },
        {
          referrerUserId: "user_hua",
          providerId: highScoreProv.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "親自雇用非常滿意",
        },
        {
          referrerUserId: "user_hua",
          providerId: suspendedProv.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "曾合作但後續被私密踩雷停權",
        },
      ],
    });

    const results = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      category: "plumbing_electrical",
      serviceArea: "台北市信義區",
    });

    const testNames = results
      .map((r) => r.name)
      .filter((name) => name.startsWith("測試水電"));
    expect(testNames).toEqual([
      "測試水電B-親自雇用高分",
      "測試水電A-僅認識",
    ]);
  });

  it("connects bidirectional friendships via invite link and prevents self-invite", async () => {
    const [u1, u2] = await Promise.all([
      prisma.user.create({ data: { displayName: "測試甲" } }),
      prisma.user.create({ data: { displayName: "測試乙" } }),
    ]);
    createdUserIds.push(u1.id, u2.id);

    await expect(
      friendshipService.connectFriends(u1.id, u1.id)
    ).rejects.toThrow(DomainError);

    const first = await friendshipService.connectFriends(
      u1.id,
      u2.id,
      FriendshipSource.INVITE_LINK
    );
    expect(first.created).toBe(true);

    // Idempotent second call
    const second = await friendshipService.connectFriends(
      u1.id,
      u2.id,
      FriendshipSource.INVITE_LINK
    );
    expect(second.created).toBe(false);

    // Both directions exist
    const friendsOf1 = await friendshipService.listFriends(u1.id);
    const friendsOf2 = await friendshipService.listFriends(u2.id);
    expect(friendsOf1.some((f) => f.id === u2.id)).toBe(true);
    expect(friendsOf2.some((f) => f.id === u1.id)).toBe(true);
  });
});
