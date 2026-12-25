import { describe, it, expect, afterAll } from "vitest";
import { PrismaClient, ReferralRequestStatus } from "@prisma/client";
import { ProviderService } from "@/server/services/provider.service";
import { GraphSearchService } from "@/server/services/graph-search.service";
import { RequestCardService } from "@/server/services/request-card.service";

const prisma = new PrismaClient();
const providerService = new ProviderService(prisma);
const searchService = new GraphSearchService(prisma);
const requestService = new RequestCardService(prisma);

const createdUserIds: string[] = [];
const createdProviderIds: string[] = [];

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

describe("V2 Dual-Entry: Self-Expert Discovery, Network Jobs Wall & Self-Pitch", () => {
  it("surfaces 1st/2nd-degree self-expert profiles in 找專家 search", async () => {
    const [seeker, friend1, friend2, outsider] = await Promise.all([
      prisma.user.create({ data: { displayName: "V2搜尋者" } }),
      prisma.user.create({ data: { displayName: "V2一度專家" } }),
      prisma.user.create({ data: { displayName: "V2二度專家" } }),
      prisma.user.create({ data: { displayName: "V2網外路人" } }),
    ]);
    createdUserIds.push(seeker.id, friend1.id, friend2.id, outsider.id);

    await prisma.friendship.createMany({
      data: [
        { userId: seeker.id, friendId: friend1.id },
        { userId: friend1.id, friendId: seeker.id },
        { userId: friend1.id, friendId: friend2.id },
        { userId: friend2.id, friendId: friend1.id },
      ],
    });

    const p1 = await providerService.upsertSelfExpertProfile(friend1.id, {
      name: "阿傑前端顧問",
      phone: "0910-111-222",
      lineContact: "jay_dev",
      categories: ["網站開發"],
      serviceAreas: ["新竹縣竹北市"],
    });
    const p2 = await providerService.upsertSelfExpertProfile(friend2.id, {
      name: "小花平面設計",
      phone: "",
      lineContact: "flower_design",
      categories: ["平面設計"],
      serviceAreas: ["新竹縣竹北市"],
    });
    const pOut = await providerService.upsertSelfExpertProfile(outsider.id, {
      name: "網外專家",
      phone: "0999-000-000",
      lineContact: "",
      categories: ["網站開發"],
      serviceAreas: ["新竹縣竹北市"],
    });
    createdProviderIds.push(p1.id, p2.id, pOut.id);

    const results = await searchService.searchTrustedNetwork({
      seekerUserId: seeker.id,
    });

    const found1 = results.find((r) => r.providerId === p1.id);
    const found2 = results.find((r) => r.providerId === p2.id);
    const foundOut = results.find((r) => r.providerId === pOut.id);

    expect(found1?.degree).toBe(1);
    expect(found1?.isSelfExpert).toBe(true);
    expect(found2?.degree).toBe(2);
    expect(found2?.isSelfExpert).toBe(true);
    expect(foundOut).toBeUndefined();

    // Self-expert can also find themselves directly in search
    const selfSearch = await searchService.searchTrustedNetwork({
      seekerUserId: friend1.id,
      keyword: "網站",
    });
    expect(selfSearch.some((r) => r.providerId === p1.id && r.isMe)).toBe(true);

    // Chinese keyword matches preset category label (e.g., "水電" -> "plumbing_electrical")
    const plumberByChineseKeyword = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      keyword: "水電",
    });
    expect(
      plumberByChineseKeyword.some((r) => r.categories.includes("plumbing_electrical"))
    ).toBe(true);

    // User's own pocket-list endorsed providers also appear in their own 找專家 search (degree 0, not isMe)
    const ownPocketSearch = await searchService.searchTrustedNetwork({
      seekerUserId: "user_hua",
      keyword: "陳師傅",
    });
    const ownEndorsed = ownPocketSearch.find((r) => r.name === "陳師傅 - 竹北水電");
    expect(ownEndorsed).toBeDefined();
    expect(ownEndorsed?.degree).toBe(0);
    expect(ownEndorsed?.isMe).toBe(false);
    expect(ownEndorsed?.isSelfExpert).toBe(false);
  });

  it("lists 1st/2nd-degree network jobs in 找案子 and supports self-pitching", async () => {
    const [poster, bridge, expert, stranger] = await Promise.all([
      prisma.user.create({ data: { displayName: "發案人阿宏" } }),
      prisma.user.create({ data: { displayName: "共同好友小茹" } }),
      prisma.user.create({ data: { displayName: "接案專家阿翰" } }),
      prisma.user.create({ data: { displayName: "陌生發案人" } }),
    ]);
    createdUserIds.push(poster.id, bridge.id, expert.id, stranger.id);

    await prisma.friendship.createMany({
      data: [
        { userId: poster.id, friendId: bridge.id },
        { userId: bridge.id, friendId: poster.id },
        { userId: bridge.id, friendId: expert.id },
        { userId: expert.id, friendId: bridge.id },
      ],
    });

    const job = await requestService.createRequestCard(poster.id, {
      category: "平面設計",
      serviceArea: "台北市大安區",
      description: "需要一位熟人設計師幫忙做品牌 Logo 與名片設計。",
    });
    await requestService.createRequestCard(stranger.id, {
      category: "平面設計",
      serviceArea: "台北市大安區",
      description: "陌生人的案子不該出現在熟人牆上。",
    });

    const feed = await requestService.listNetworkJobs(expert.id);
    expect(feed).toHaveLength(1);
    expect(feed[0]?.id).toBe(job.id);
    expect(feed[0]?.degree).toBe(2);
    expect(feed[0]?.viaFriendName).toBe("共同好友小茹");

    // Self-pitch on the job
    const pitched = await requestService.selfPitchForRequest(expert.id, {
      shareToken: job.shareToken,
      pitch: "我有五年品牌識別設計經驗，這週就能討論需求！",
      phone: "0955-123-456",
      lineContact: "han_design",
    });
    createdProviderIds.push(pitched.providerId);

    const posterCards = await requestService.listMyRequestCards(poster.id);
    expect(posterCards[0]?.status).toBe(ReferralRequestStatus.MATCHED);
    expect(posterCards[0]?.recommendations).toHaveLength(1);
    expect(posterCards[0]?.recommendations[0]?.recommenderName).toContain(
      "毛遂自薦"
    );
  });
});
