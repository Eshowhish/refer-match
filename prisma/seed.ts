import { PrismaClient, EndorsementTier, FriendshipSource } from "@prisma/client";

const prisma = new PrismaClient();

export const DEMO_USERS = [
  {
    id: "user_ming",
    displayName: "小明",
    name: "小明",
    email: "ming@demo.refermatch.local",
    region: "新竹縣竹北市",
    pointsBalance: 100,
  },
  {
    id: "user_hua",
    displayName: "阿華",
    name: "阿華",
    email: "hua@demo.refermatch.local",
    region: "新竹縣竹北市",
    pointsBalance: 250,
  },
  {
    id: "user_mei",
    displayName: "小美",
    name: "小美",
    email: "mei@demo.refermatch.local",
    region: "新竹市東區",
    pointsBalance: 130,
  },
  {
    id: "user_wei",
    displayName: "大衛",
    name: "大衛",
    email: "wei@demo.refermatch.local",
    region: "台北市大安區",
    pointsBalance: 0,
  },
] as const;

async function upsertBidirectionalFriendship(
  userA: string,
  userB: string,
  source: FriendshipSource = FriendshipSource.INVITE_LINK
) {
  await prisma.$transaction([
    prisma.friendship.upsert({
      where: { userId_friendId: { userId: userA, friendId: userB } },
      update: {},
      create: { userId: userA, friendId: userB, source },
    }),
    prisma.friendship.upsert({
      where: { userId_friendId: { userId: userB, friendId: userA } },
      update: {},
      create: { userId: userB, friendId: userA, source },
    }),
  ]);
}

async function main() {
  for (const user of DEMO_USERS) {
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        displayName: user.displayName,
        name: user.name,
        region: user.region,
      },
      create: user,
    });
  }

  // Graph: 小明 (Seeker) <-> 阿華 (1st) <-> 小美 (2nd) <-> 大衛 (3rd from 小明)
  await upsertBidirectionalFriendship("user_ming", "user_hua");
  await upsertBidirectionalFriendship("user_hua", "user_mei");
  await upsertBidirectionalFriendship("user_mei", "user_wei");

  // Sample Providers
  const providerChen = await prisma.providerProfile.upsert({
    where: { id: "prov_chen_plumber" },
    update: {},
    create: {
      id: "prov_chen_plumber",
      name: "陳師傅 - 竹北水電",
      phone: "0912-345-678",
      lineContact: "chen_plumber_zb",
      categories: ["plumbing_electrical"],
      serviceAreas: ["新竹縣竹北市", "新竹市東區"],
      createdByUserId: "user_hua",
    },
  });

  const providerLin = await prisma.providerProfile.upsert({
    where: { id: "prov_lin_ac" },
    update: {},
    create: {
      id: "prov_lin_ac",
      name: "林師傅冷氣清洗",
      phone: "0922-888-999",
      lineContact: "lin_ac_care",
      categories: ["ac_appliance"],
      serviceAreas: ["新竹縣竹北市", "新竹市東區", "新竹市北區"],
      createdByUserId: "user_mei",
    },
  });

  const providerWang = await prisma.providerProfile.upsert({
    where: { id: "prov_wang_clean" },
    update: {},
    create: {
      id: "prov_wang_clean",
      name: "王阿姨居家細清",
      phone: "0933-111-222",
      lineContact: "wang_clean_tp",
      categories: ["home_cleaning"],
      serviceAreas: ["台北市大安區", "台北市信義區"],
      createdByUserId: "user_wei",
    },
  });

  // Endorsements:
  // 1st-degree (阿華 -> 陳師傅)
  await prisma.endorsement.upsert({
    where: {
      referrerUserId_providerId: {
        referrerUserId: "user_hua",
        providerId: providerChen.id,
      },
    },
    update: {},
    create: {
      referrerUserId: "user_hua",
      providerId: providerChen.id,
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "上次浴室漏水當天就來修，報價實在不亂加價。",
    },
  });

  // 2nd-degree (小美 -> 林師傅)
  await prisma.endorsement.upsert({
    where: {
      referrerUserId_providerId: {
        referrerUserId: "user_mei",
        providerId: providerLin.id,
      },
    },
    update: {},
    create: {
      referrerUserId: "user_mei",
      providerId: providerLin.id,
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "洗冷氣很仔細，還會幫地板做好防護。",
    },
  });

  // 3rd-degree from 小明 (大衛 -> 王阿姨, should NOT appear in 小明's 2-hop search)
  await prisma.endorsement.upsert({
    where: {
      referrerUserId_providerId: {
        referrerUserId: "user_wei",
        providerId: providerWang.id,
      },
    },
    update: {},
    create: {
      referrerUserId: "user_wei",
      providerId: providerWang.id,
      tier: EndorsementTier.ACQUAINTANCE_ONLY,
      comment: "鄰居介紹的清潔阿姨，風評不錯。",
    },
  });

  console.log("Seed completed: 4 demo users, 3 friendships, 3 providers, 3 endorsements.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
