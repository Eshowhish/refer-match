import { describe, it, expect, afterAll } from "vitest";
import {
  EndorsementTier,
  NotificationType,
  PrismaClient,
  ReferralRequestStatus,
} from "@prisma/client";
import { RequestCardService } from "@/server/services/request-card.service";
import { GraphSearchService } from "@/server/services/graph-search.service";
import { DomainError } from "@/server/services/provider.service";

const prisma = new PrismaClient();
const requestService = new RequestCardService(prisma);
const searchService = new GraphSearchService(prisma);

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

describe("M4 Viral Request Card & Graph Edge Expansion", () => {
  it("creates 1st-degree trust edge, notifies seeker, and surfaces provider in search", async () => {
    const [seeker, recommender] = await Promise.all([
      prisma.user.create({ data: { displayName: "求救阿哲" } }),
      prisma.user.create({ data: { displayName: "熱心小芸" } }),
    ]);
    createdUserIds.push(seeker.id, recommender.id);

    const card = await requestService.createRequestCard(seeker.id, {
      category: "plumbing_electrical",
      serviceArea: "新竹縣竹北市",
      description: "廚房流理台下方水管滴水，想找竹北水電師傅來看。",
    });

    // Self-recommendation must fail
    await expect(
      requestService.recommendNewProviderForRequest(seeker.id, {
        shareToken: card.shareToken,
        name: "自己推薦",
        phone: "0911-000-000",
        lineContact: "",
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "不應該允許自己推薦給自己",
      })
    ).rejects.toThrow(DomainError);

    const result = await requestService.recommendNewProviderForRequest(
      recommender.id,
      {
        shareToken: card.shareToken,
        name: "吳師傅 - 竹北抓漏水電",
        phone: "0977-111-222",
        lineContact: "wu_plumber",
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "修水管非常俐落，價格實在！",
      }
    );
    createdProviderIds.push(result.providerId);

    expect(result.degreeCreated).toBe(1);

    // Request status becomes MATCHED
    const publicCard = await requestService.getPublicRequestCard(card.shareToken);
    expect(publicCard?.status).toBe(ReferralRequestStatus.MATCHED);

    // Seeker immediately finds the provider in 1st-degree search
    const matches = await searchService.searchTrustedNetwork({
      seekerUserId: seeker.id,
      category: "plumbing_electrical",
      serviceArea: "新竹縣竹北市",
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]?.name).toBe("吳師傅 - 竹北抓漏水電");
    expect(matches[0]?.degree).toBe(1);
    expect(matches[0]?.connectorNames).toEqual(["熱心小芸"]);

    // Notification created for seeker
    const notifications = await prisma.notification.findMany({
      where: {
        userId: seeker.id,
        type: NotificationType.REQUEST_RECOMMENDED,
      },
    });
    expect(notifications).toHaveLength(1);
  });

  it("tracks 1-hop forward (?via=) and creates 2nd-degree trust chain", async () => {
    const [seeker, forwarder, secondHop] = await Promise.all([
      prisma.user.create({ data: { displayName: "發卡人阿國" } }),
      prisma.user.create({ data: { displayName: "轉傳人小婷" } }),
      prisma.user.create({ data: { displayName: "二度推薦人阿強" } }),
    ]);
    createdUserIds.push(seeker.id, forwarder.id, secondHop.id);

    const card = await requestService.createRequestCard(seeker.id, {
      category: "ac_appliance",
      serviceArea: "台中市西屯區",
      description: "客廳變頻冷氣不冷，需要西屯區師傅檢修補冷媒。",
    });

    // Forwarder generates tracked link
    const { forwardPath } = await requestService.recordForwardIntent(
      card.shareToken,
      forwarder.id
    );
    expect(forwardPath).toContain(`via=${forwarder.id}`);

    // Second-hop user recommends via forwarder
    const rec = await requestService.recommendNewProviderForRequest(
      secondHop.id,
      {
        shareToken: card.shareToken,
        viaUserId: forwarder.id,
        name: "蔡師傅冷氣空調",
        phone: "0966-333-444",
        lineContact: "",
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "檢修冷氣很老實，不會亂喊換主機板。",
      }
    );
    createdProviderIds.push(rec.providerId);

    expect(rec.degreeCreated).toBe(2);

    // Seeker finds provider at degree 2 with full connector chain
    const matches = await searchService.searchTrustedNetwork({
      seekerUserId: seeker.id,
      category: "ac_appliance",
      serviceArea: "台中市西屯區",
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]?.degree).toBe(2);
    expect(matches[0]?.connectorNames).toEqual(["轉傳人小婷", "二度推薦人阿強"]);

    // Closing the request blocks further recommendations
    await requestService.closeRequestCard(seeker.id, card.id);
    await expect(
      requestService.recommendNewProviderForRequest(forwarder.id, {
        shareToken: card.shareToken,
        name: "結案後師傅",
        phone: "0912-000-000",
        lineContact: "",
        tier: EndorsementTier.ACQUAINTANCE_ONLY,
        comment: "結案後不該再被推薦",
      })
    ).rejects.toThrow(DomainError);
  });
});
