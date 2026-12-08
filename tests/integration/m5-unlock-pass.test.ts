import { describe, it, expect, afterAll } from "vitest";
import { EndorsementTier, PrismaClient } from "@prisma/client";
import { UnlockPassService } from "@/server/services/unlock-pass.service";
import { NotificationService } from "@/server/services/notification.service";
import { DomainError } from "@/server/services/provider.service";

const prisma = new PrismaClient();
const notificationService = new NotificationService(prisma);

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

describe("M5 Contact Unlock, Referral Pass & Notifications", () => {
  it("unlocks 2nd-degree provider, notifies both connectors, and restricts contact info to seeker", async () => {
    const [seeker, friendA, friendB, stranger] = await Promise.all([
      prisma.user.create({ data: { displayName: "解鎖者小新" } }),
      prisma.user.create({ data: { displayName: "一度好友阿呆" } }),
      prisma.user.create({ data: { displayName: "二度好友正男" } }),
      prisma.user.create({ data: { displayName: "路人甲" } }),
    ]);
    createdUserIds.push(seeker.id, friendA.id, friendB.id, stranger.id);

    await prisma.friendship.createMany({
      data: [
        { userId: seeker.id, friendId: friendA.id },
        { userId: friendA.id, friendId: seeker.id },
        { userId: friendA.id, friendId: friendB.id },
        { userId: friendB.id, friendId: friendA.id },
      ],
    });

    const provider = await prisma.providerProfile.create({
      data: {
        name: "高師傅 - 居家水電",
        phone: "0988-777-666",
        lineContact: "kao_plumber",
        categories: ["plumbing_electrical"],
        serviceAreas: ["新竹縣竹北市"],
      },
    });
    createdProviderIds.push(provider.id);

    await prisma.endorsement.create({
      data: {
        referrerUserId: friendB.id,
        providerId: provider.id,
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "修水電非常專業",
      },
    });

    const unlockService = new UnlockPassService(prisma, 5);
    const firstUnlock = await unlockService.unlockProvider(
      seeker.id,
      provider.id
    );
    expect(firstUnlock.reused).toBe(false);
    expect(firstUnlock.passCode).toMatch(/^RM-[A-Z0-9]{6}$/);

    // Idempotent second unlock returns same pass without consuming quota
    const secondUnlock = await unlockService.unlockProvider(
      seeker.id,
      provider.id
    );
    expect(secondUnlock.reused).toBe(true);
    expect(secondUnlock.passCode).toBe(firstUnlock.passCode);

    // Seeker sees contact info
    const seekerView = await unlockService.getPassByCode(
      firstUnlock.passCode,
      seeker.id
    );
    expect(seekerView?.isSeekerViewer).toBe(true);
    expect(seekerView?.provider.phone).toBe("0988-777-666");
    expect(seekerView?.provider.lineContact).toBe("kao_plumber");
    expect(seekerView?.connectorNames).toEqual(["一度好友阿呆", "二度好友正男"]);

    // Stranger viewing the same pass link does NOT see phone or LINE ID
    const strangerView = await unlockService.getPassByCode(
      firstUnlock.passCode,
      stranger.id
    );
    expect(strangerView?.isSeekerViewer).toBe(false);
    expect(strangerView?.provider.phone).toBeNull();
    expect(strangerView?.provider.lineContact).toBeNull();

    // Both connectors received PASS_UNLOCKED notifications
    expect(await notificationService.getUnreadCount(friendA.id)).toBe(1);
    expect(await notificationService.getUnreadCount(friendB.id)).toBe(1);

    const notifsA = await notificationService.listNotifications(friendA.id);
    expect(notifsA[0]?.title).toContain("解鎖者小新");
    expect(notifsA[0]?.linkHref).toBe(`/pass/${firstUnlock.passCode}`);

    await notificationService.markAllAsRead(friendA.id);
    expect(await notificationService.getUnreadCount(friendA.id)).toBe(0);
  });

  it("enforces daily unlock quota and blocks out-of-network unlocks", async () => {
    const [seeker, friend, outsider] = await Promise.all([
      prisma.user.create({ data: { displayName: "限額測試員" } }),
      prisma.user.create({ data: { displayName: "限額好友" } }),
      prisma.user.create({ data: { displayName: "網外陌生人" } }),
    ]);
    createdUserIds.push(seeker.id, friend.id, outsider.id);

    await prisma.friendship.createMany({
      data: [
        { userId: seeker.id, friendId: friend.id },
        { userId: friend.id, friendId: seeker.id },
      ],
    });

    const [p1, p2, p3, pOutside] = await Promise.all([
      prisma.providerProfile.create({
        data: {
          name: "師傅一號",
          phone: "0901-111-111",
          categories: ["plumbing_electrical"],
          serviceAreas: ["新竹縣竹北市"],
        },
      }),
      prisma.providerProfile.create({
        data: {
          name: "師傅二號",
          phone: "0902-222-222",
          categories: ["plumbing_electrical"],
          serviceAreas: ["新竹縣竹北市"],
        },
      }),
      prisma.providerProfile.create({
        data: {
          name: "師傅三號",
          phone: "0903-333-333",
          categories: ["plumbing_electrical"],
          serviceAreas: ["新竹縣竹北市"],
        },
      }),
      prisma.providerProfile.create({
        data: {
          name: "網外師傅",
          phone: "0904-444-444",
          categories: ["plumbing_electrical"],
          serviceAreas: ["新竹縣竹北市"],
        },
      }),
    ]);
    createdProviderIds.push(p1.id, p2.id, p3.id, pOutside.id);

    await prisma.endorsement.createMany({
      data: [
        {
          referrerUserId: friend.id,
          providerId: p1.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "推薦一號",
        },
        {
          referrerUserId: friend.id,
          providerId: p2.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "推薦二號",
        },
        {
          referrerUserId: friend.id,
          providerId: p3.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "推薦三號",
        },
        {
          referrerUserId: outsider.id,
          providerId: pOutside.id,
          tier: EndorsementTier.PERSONALLY_HIRED,
          comment: "網外推薦",
        },
      ],
    });

    const strictService = new UnlockPassService(prisma, 2);

    // Out-of-network blocked
    await expect(
      strictService.unlockProvider(seeker.id, pOutside.id)
    ).rejects.toThrow(DomainError);

    // 1st & 2nd succeed
    await strictService.unlockProvider(seeker.id, p1.id);
    await strictService.unlockProvider(seeker.id, p2.id);

    // 3rd distinct provider exceeds daily limit of 2
    await expect(
      strictService.unlockProvider(seeker.id, p3.id)
    ).rejects.toThrow(/今日解鎖已達上限/);
  });
});
