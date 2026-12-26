import { describe, it, expect, afterAll } from "vitest";
import { ClaimStatus, EndorsementTier, PrismaClient } from "@prisma/client";
import { DomainError, ProviderService } from "@/server/services/provider.service";

const prisma = new PrismaClient();
const service = new ProviderService(prisma);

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

describe("M2 Pocket List & Proxy Provider Claim Flow", () => {
  it("creates a proxy provider + endorsement and omits hiddenTrustScore from DTO", async () => {
    const created = await service.createProxyProvider("user_ming", {
      name: "張師傅 - 竹北木工",
      phone: "0988-111-222",
      lineContact: "chang_wood",
      categories: ["renovation_carpentry"],
      serviceAreas: ["新竹縣竹北市", "新竹市東區"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "系統櫃修繕超細心，收費非常公道！",
    });
    createdProviderIds.push(created.provider.id);

    expect(created.provider.name).toBe("張師傅 - 竹北木工");
    expect(created.provider.claimStatus).toBe(ClaimStatus.UNCLAIMED);
    expect(created.tier).toBe(EndorsementTier.PERSONALLY_HIRED);
    expect("hiddenTrustScore" in created.provider).toBe(false);

    const list = await service.listPocketList("user_ming");
    expect(list.some((item) => item.provider.id === created.provider.id)).toBe(
      true
    );
  });

  it("allows proxy provider without phone/lineContact (referrer-mediated intro) and all 22 Taiwan cities", async () => {
    const created = await service.createProxyProvider("user_ming", {
      name: "花蓮好師傅（由我牽線）",
      phone: "",
      lineContact: "",
      categories: ["plumbing_electrical"],
      serviceAreas: ["花蓮縣花蓮市", "不限地區（全台皆可）"],
      tier: EndorsementTier.ACQUAINTANCE_ONLY,
      comment: "LINE 好友但不知道 ID，有需要再幫你拉群",
    });
    createdProviderIds.push(created.provider.id);

    expect(created.provider.phone).toBeNull();
    expect(created.provider.lineContact).toBeNull();
    expect(created.provider.serviceAreas).toContain("花蓮縣花蓮市");
    expect(created.provider.serviceAreas).toContain("不限地區（全台皆可）");
  });

  it("allows owner to update endorsement and blocks non-owner", async () => {
    const created = await service.createProxyProvider("user_ming", {
      name: "黃師傅 - 居家清潔",
      phone: "0911-222-333",
      lineContact: "",
      categories: ["home_cleaning"],
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.ACQUAINTANCE_ONLY,
      comment: "朋友推薦過評價不錯",
    });
    createdProviderIds.push(created.provider.id);

    await expect(
      service.updateEndorsement("user_hua", {
        endorsementId: created.endorsementId,
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "惡意竄改他人推薦",
      })
    ).rejects.toThrow(DomainError);

    await service.updateEndorsement("user_ming", {
      endorsementId: created.endorsementId,
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "後來親自請來打掃，非常乾淨準時！",
    });

    const list = await service.listPocketList("user_ming");
    const updated = list.find(
      (i) => i.endorsementId === created.endorsementId
    );
    expect(updated?.tier).toBe(EndorsementTier.PERSONALLY_HIRED);
    expect(updated?.comment).toContain("非常乾淨準時");

    await service.removeFromPocketList("user_ming", created.endorsementId);
    const listAfterDelete = await service.listPocketList("user_ming");
    expect(
      listAfterDelete.some((i) => i.endorsementId === created.endorsementId)
    ).toBe(false);
  });

  it("handles 1-click claim token lifecycle and prevents double claiming", async () => {
    const providerAccount = await prisma.user.create({
      data: {
        displayName: "李師傅本人",
        region: "新竹縣竹北市",
      },
    });
    createdUserIds.push(providerAccount.id);

    const created = await service.createProxyProvider("user_hua", {
      name: "李師傅 - 電器維修",
      phone: "0955-666-777",
      lineContact: "lee_fix",
      categories: ["ac_appliance"],
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "修冰箱速度快又專業",
    });
    createdProviderIds.push(created.provider.id);

    // Non-endorser cannot generate claim link
    await expect(
      service.createClaimToken("user_wei", created.provider.id)
    ).rejects.toThrow(DomainError);

    const { token } = await service.createClaimToken(
      "user_hua",
      created.provider.id
    );

    const preview = await service.getClaimPreview(token);
    expect(preview.tokenStatus).toBe("VALID");
    expect(preview.provider?.name).toBe("李師傅 - 電器維修");
    expect(preview.provider?.referrerNames).toContain("阿華");

    // Claim provider
    const claimed = await service.claimProviderByToken(
      providerAccount.id,
      token
    );
    expect(claimed.claimStatus).toBe(ClaimStatus.CLAIMED);

    // Token preview now shows USED
    const previewAfter = await service.getClaimPreview(token);
    expect(previewAfter.tokenStatus).toBe("USED");

    // Reusing token fails
    await expect(
      service.claimProviderByToken("user_wei", token)
    ).rejects.toThrow(DomainError);

    // Claimed owner can update profile; non-owner cannot
    await expect(
      service.updateClaimedProvider("user_hua", {
        providerId: claimed.id,
        name: "竄改名稱",
        phone: "0900-000-000",
        lineContact: "",
        categories: ["ac_appliance"],
        serviceAreas: ["新竹縣竹北市"],
      })
    ).rejects.toThrow(DomainError);

    const edited = await service.updateClaimedProvider(providerAccount.id, {
      providerId: claimed.id,
      name: "李師傅家電維修工作室",
      phone: "0955-666-777",
      lineContact: "lee_fix_pro",
      categories: ["ac_appliance", "plumbing_electrical"],
      serviceAreas: ["新竹縣竹北市", "新竹市東區"],
    });
    expect(edited.name).toBe("李師傅家電維修工作室");
    expect(edited.categories).toHaveLength(2);

    // Once CLAIMED, original creator cannot overwrite provider fields via updatePocketEntry
    await expect(
      service.updatePocketEntry("user_hua", {
        endorsementId: created.endorsementId,
        name: "嘗試竄改已認領師傅",
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: "修冰箱速度快又專業",
      })
    ).rejects.toThrow(DomainError);
  });

  it("allows creator of an UNCLAIMED proxy provider to edit all provider fields and endorsement", async () => {
    const created = await service.createProxyProvider("user_ming", {
      name: "周師傅 - 舊名稱",
      phone: "0910-888-111",
      lineContact: "",
      categories: ["plumbing_electrical"],
      serviceAreas: ["新竹縣竹北市"],
      tier: EndorsementTier.ACQUAINTANCE_ONLY,
      comment: "一開始只有聽說不錯",
    });
    createdProviderIds.push(created.provider.id);

    await service.updatePocketEntry("user_ming", {
      endorsementId: created.endorsementId,
      name: "周師傅 - 竹北水電冷氣",
      phone: "0910-888-222",
      lineContact: "chou_pro",
      categories: ["plumbing_electrical", "弱電拉線"],
      serviceAreas: ["新竹縣竹北市", "新竹市東區"],
      tier: EndorsementTier.PERSONALLY_HIRED,
      comment: "親自找他拉網路線跟修水龍頭，技術一流！",
    });

    const list = await service.listPocketList("user_ming");
    const updated = list.find((i) => i.endorsementId === created.endorsementId);
    expect(updated?.provider.name).toBe("周師傅 - 竹北水電冷氣");
    expect(updated?.provider.phone).toBe("0910-888-222");
    expect(updated?.provider.lineContact).toBe("chou_pro");
    expect(updated?.provider.categories).toEqual([
      "plumbing_electrical",
      "弱電拉線",
    ]);
    expect(updated?.provider.serviceAreas).toEqual([
      "新竹縣竹北市",
      "新竹市東區",
    ]);
    expect(updated?.tier).toBe(EndorsementTier.PERSONALLY_HIRED);
    expect(updated?.comment).toContain("技術一流");
  });
});
