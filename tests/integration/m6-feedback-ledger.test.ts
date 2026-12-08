import { describe, it, expect, afterAll } from "vitest";
import {
  EndorsementTier,
  NotificationType,
  PrismaClient,
  ProviderStatus,
  ReferralLeadStatus,
} from "@prisma/client";
import { UnlockPassService } from "@/server/services/unlock-pass.service";
import { FeedbackLedgerService } from "@/server/services/feedback-ledger.service";
import { GraphSearchService } from "@/server/services/graph-search.service";
import { DomainError } from "@/server/services/provider.service";

const prisma = new PrismaClient();
const unlockService = new UnlockPassService(prisma, 10);
const feedbackService = new FeedbackLedgerService(prisma);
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

describe("M6 Dual-Track Feedback, Silent Demotion & Points Ledger", () => {
  it("vouches publicly, credits Thank-You Coffee Points atomically, and blocks duplicate submissions", async () => {
    const [seeker, bridge, endorser] = await Promise.all([
      prisma.user.create({ data: { displayName: "好評需求方", pointsBalance: 0 } }),
      prisma.user.create({ data: { displayName: "橋樑好友", pointsBalance: 0 } }),
      prisma.user.create({ data: { displayName: "背書好友", pointsBalance: 0 } }),
    ]);
    createdUserIds.push(seeker.id, bridge.id, endorser.id);

    await prisma.friendship.createMany({
      data: [
        { userId: seeker.id, friendId: bridge.id },
        { userId: bridge.id, friendId: seeker.id },
        { userId: bridge.id, friendId: endorser.id },
        { userId: endorser.id, friendId: bridge.id },
      ],
    });

    const provider = await prisma.providerProfile.create({
      data: {
        name: "周師傅 - 精準水電",
        phone: "0919-000-111",
        categories: ["plumbing_electrical"],
        serviceAreas: ["新竹縣竹北市"],
        hiddenTrustScore: 100,
      },
    });
    createdProviderIds.push(provider.id);

    await prisma.endorsement.create({
      data: {
        referrerUserId: endorser.id,
        providerId: provider.id,
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "修繕非常用心",
      },
    });

    const { passCode } = await unlockService.unlockProvider(
      seeker.id,
      provider.id
    );

    const res = await feedbackService.submitFeedback(seeker.id, {
      passCode,
      isPositive: true,
      publicComment: "師傅準時又專業，價格完全透明！",
    });

    expect(res.isPositive).toBe(true);
    expect(res.totalPointsAwarded).toBe(150); // 50 (bridge) + 100 (personally hired endorser)
    expect(res.providerAutoSuspended).toBe(false);

    // Lead marked COMPLETED & seeker added PERSONALLY_HIRED endorsement
    const lead = await prisma.referralLead.findUnique({ where: { passCode } });
    expect(lead?.status).toBe(ReferralLeadStatus.COMPLETED);

    const seekerEndorsement = await prisma.endorsement.findUnique({
      where: {
        referrerUserId_providerId: {
          referrerUserId: seeker.id,
          providerId: provider.id,
        },
      },
    });
    expect(seekerEndorsement?.tier).toBe(EndorsementTier.PERSONALLY_HIRED);

    // Balances & Ledger updated
    const [updatedBridge, updatedEndorser] = await Promise.all([
      prisma.user.findUnique({ where: { id: bridge.id } }),
      prisma.user.findUnique({ where: { id: endorser.id } }),
    ]);
    expect(updatedBridge?.pointsBalance).toBe(50);
    expect(updatedEndorser?.pointsBalance).toBe(100);

    const endorserLedger = await feedbackService.listRewardLedger(endorser.id);
    expect(endorserLedger).toHaveLength(1);
    expect(endorserLedger[0]?.pointsDelta).toBe(100);

    // Duplicate feedback strictly blocked
    await expect(
      feedbackService.submitFeedback(seeker.id, {
        passCode,
        isPositive: true,
        publicComment: "重複刷點數測試",
      })
    ).rejects.toThrow(DomainError);
  });

  it("silently demotes and auto-suspends provider after 2 distinct private quality flags", async () => {
    const [seeker1, seeker2, friend] = await Promise.all([
      prisma.user.create({ data: { displayName: "踩雷需求方一" } }),
      prisma.user.create({ data: { displayName: "踩雷需求方二" } }),
      prisma.user.create({ data: { displayName: "無辜推薦好友" } }),
    ]);
    createdUserIds.push(seeker1.id, seeker2.id, friend.id);

    await prisma.friendship.createMany({
      data: [
        { userId: seeker1.id, friendId: friend.id },
        { userId: friend.id, friendId: seeker1.id },
        { userId: seeker2.id, friendId: friend.id },
        { userId: friend.id, friendId: seeker2.id },
      ],
    });

    const provider = await prisma.providerProfile.create({
      data: {
        name: "地雷測試師傅",
        phone: "0900-999-888",
        categories: ["home_cleaning"],
        serviceAreas: ["台北市信義區"],
        hiddenTrustScore: 100,
      },
    });
    createdProviderIds.push(provider.id);

    await prisma.endorsement.create({
      data: {
        referrerUserId: friend.id,
        providerId: provider.id,
        tier: EndorsementTier.ACQUAINTANCE_ONLY,
        comment: "聽朋友提過",
      },
    });

    const pass1 = await unlockService.unlockProvider(seeker1.id, provider.id);
    const pass2 = await unlockService.unlockProvider(seeker2.id, provider.id);

    // 1st private flag: demoted (-40 -> 60), still ACTIVE, zero points/flag notifications to friend
    const flag1 = await feedbackService.submitFeedback(seeker1.id, {
      passCode: pass1.passCode,
      isPositive: false,
      privateFlagReason: "臨時坐地起價或報價與事前差異過大",
    });
    expect(flag1.providerAutoSuspended).toBe(false);

    const afterFirst = await prisma.providerProfile.findUnique({
      where: { id: provider.id },
    });
    expect(afterFirst?.hiddenTrustScore).toBe(60);
    expect(afterFirst?.status).toBe(ProviderStatus.ACTIVE);

    // Verify no POINTS_CREDITED or negative notification sent to friend
    const pointNotifs = await prisma.notification.findMany({
      where: { userId: friend.id, type: NotificationType.POINTS_CREDITED },
    });
    expect(pointNotifs).toHaveLength(0);

    // 2nd distinct seeker flags: auto-suspended!
    const flag2 = await feedbackService.submitFeedback(seeker2.id, {
      passCode: pass2.passCode,
      isPositive: false,
      privateFlagReason: "施工品質不佳或未解決問題",
    });
    expect(flag2.providerAutoSuspended).toBe(true);

    const afterSecond = await prisma.providerProfile.findUnique({
      where: { id: provider.id },
    });
    expect(afterSecond?.status).toBe(ProviderStatus.SUSPENDED);

    // Immediately hidden from trusted network search
    const searchAfterSuspend = await searchService.searchTrustedNetwork({
      seekerUserId: seeker1.id,
      category: "home_cleaning",
      serviceArea: "台北市信義區",
    });
    expect(searchAfterSuspend.some((r) => r.providerId === provider.id)).toBe(
      false
    );
  });
});
