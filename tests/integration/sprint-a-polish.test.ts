import { describe, it, expect, afterAll } from "vitest";
import { ClaimStatus, EndorsementTier, PrismaClient } from "@prisma/client";
import { DomainError, ProviderService } from "@/server/services/provider.service";
import { RequestCardService } from "@/server/services/request-card.service";
import { GraphSearchService } from "@/server/services/graph-search.service";

const prisma = new PrismaClient();
const providerService = new ProviderService(prisma);
const requestService = new RequestCardService(prisma);
const searchService = new GraphSearchService(prisma);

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

describe("Sprint A Polish: Deduplication, Unclaim & Request Recommendations", () => {
  it("deduplicates proxy providers by normalized phone and stacks endorsements", async () => {
    const first = await providerService.createProxyProvider("user_hua", {
      name: "許師傅 - 搬家清運",
      phone: "0981-222-333",
      lineContact: "",
      categories: ["moving_hauling"],
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "搬家動作很快又仔細",
    });
    createdProviderIds.push(first.provider.id);
    expect(first.mergedExisting).toBe(false);

    // Second user adds same phone without hyphens and adds an extra service area
    const second = await providerService.createProxyProvider("user_mei", {
      name: "許師傅搬家",
      phone: "0981222333",
      lineContact: "hsu_move",
      categories: ["moving_hauling"],
      serviceAreas: ["新竹市東區"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "搬大型家具很穩，價格公道",
    });

    expect(second.mergedExisting).toBe(true);
    expect(second.provider.id).toBe(first.provider.id);
    expect(second.provider.serviceAreas).toContain("新竹縣竹北市");
    expect(second.provider.serviceAreas).toContain("新竹市東區");

    const endorsementCount = await prisma.endorsement.count({
      where: { providerId: first.provider.id },
    });
    expect(endorsementCount).toBe(2);
  });

  it("allows claimed owner to unclaim without deleting history and blocks non-owner", async () => {
    const owner = await prisma.user.create({
      data: { displayName: "解除測試師傅" },
    });
    createdUserIds.push(owner.id);

    const created = await providerService.createProxyProvider("user_hua", {
      name: "開鎖廖師傅",
      phone: "0982-444-555",
      lineContact: "",
      categories: ["locksmith"],
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "半夜開鎖十分鐘就到",
    });
    createdProviderIds.push(created.provider.id);

    const { token } = await providerService.createClaimToken(
      "user_hua",
      created.provider.id
    );
    await providerService.claimProviderByToken(owner.id, token);

    // Non-owner cannot unclaim
    await expect(
      providerService.unclaimProvider("user_hua", created.provider.id)
    ).rejects.toThrow(DomainError);

    // Owner unclaims
    await providerService.unclaimProvider(owner.id, created.provider.id);

    const afterUnclaim = await prisma.providerProfile.findUnique({
      where: { id: created.provider.id },
      include: { _count: { select: { endorsements: true } } },
    });
    expect(afterUnclaim?.claimStatus).toBe(ClaimStatus.UNCLAIMED);
    expect(afterUnclaim?.claimedByUserId).toBeNull();
    expect(afterUnclaim?._count.endorsements).toBe(1); // History preserved
  });

  it("lists matched recommendations directly inside request cards", async () => {
    const [seeker, helper] = await Promise.all([
      prisma.user.create({ data: { displayName: "求推薦小凱" } }),
      prisma.user.create({ data: { displayName: "幫忙小安" } }),
    ]);
    createdUserIds.push(seeker.id, helper.id);

    const req = await requestService.createRequestCard(seeker.id, {
      category: "auto_moto_repair",
      serviceArea: "桃園市中壢區",
      description: "機車發不動想找中壢附近老實的機車行。",
    });

    const rec = await requestService.recommendNewProviderForRequest(helper.id, {
      shareToken: req.shareToken,
      name: "阿德機車行",
      phone: "0983-777-888",
      lineContact: "",
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "老闆很實在不亂換零件",
    });
    createdProviderIds.push(rec.providerId);

    const cards = await requestService.listMyRequestCards(seeker.id);
    expect(cards).toHaveLength(1);
    expect(cards[0]?.recommendations).toHaveLength(1);
    expect(cards[0]?.recommendations[0]?.providerName).toBe("阿德機車行");
    expect(cards[0]?.recommendations[0]?.recommenderName).toBe("幫忙小安");
  });

  it("supports custom categories on providers, search, and request cards", async () => {
    const created = await providerService.createProxyProvider("user_hua", {
      name: "毛小孩工作室",
      phone: "0984-111-222",
      lineContact: "",
      categories: ["寵物美容", "水電維修"], // custom + preset label normalized to ID
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "剪毛超有耐心，狗狗完全不怕",
    });
    createdProviderIds.push(created.provider.id);

    expect(created.provider.categories).toContain("寵物美容");
    expect(created.provider.categories).toContain("plumbing_electrical");

    // Search by exact custom category
    const byCat = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      category: "寵物美容",
    });
    expect(byCat.some((r) => r.providerId === created.provider.id)).toBe(true);

    // Search by partial keyword matching custom category
    const byKeyword = await searchService.searchTrustedNetwork({
      seekerUserId: "user_ming",
      keyword: "寵物",
    });
    expect(byKeyword.some((r) => r.providerId === created.provider.id)).toBe(
      true
    );

    // Request card with custom category
    const req = await requestService.createRequestCard("user_ming", {
      category: "鋼琴調音",
      serviceArea: "新竹縣竹北市",
      description: "家裡直立式鋼琴需要年度調音保養。",
    });
    expect(req.category).toBe("鋼琴調音");
    await prisma.referralRequest.delete({ where: { id: req.id } });
  });
});
