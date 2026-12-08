import { describe, it, expect, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  SERVICE_CATEGORIES,
  ALL_SERVICE_AREAS,
  isValidCategory,
  isValidServiceArea,
  getCategoryLabel,
} from "@/lib/taxonomy";
import { isDevAuthEnabled } from "@/lib/env";

const prisma = new PrismaClient();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("M1 Foundation", () => {
  describe("Taxonomy configuration", () => {
    it("contains all 8 preset categories and accepts 2-20 char custom categories", () => {
      expect(SERVICE_CATEGORIES).toHaveLength(8);
      expect(isValidCategory("plumbing_electrical")).toBe(true);
      expect(isValidCategory("moving_hauling")).toBe(true);
      expect(getCategoryLabel("plumbing_electrical")).toBe("水電維修");
      expect(isValidCategory("寵物美容")).toBe(true);
      expect(getCategoryLabel("寵物美容")).toBe("寵物美容");
      expect(isValidCategory("a")).toBe(false);
    });

    it("uses city + district granularity for service areas", () => {
      expect(ALL_SERVICE_AREAS.length).toBeGreaterThan(20);
      expect(isValidServiceArea("新竹縣竹北市")).toBe(true);
      expect(isValidServiceArea("台北市大安區")).toBe(true);
      expect(isValidServiceArea("火星區")).toBe(false);
    });
  });

  describe("Dev Auth guardrail", () => {
    it("is strictly disabled when NODE_ENV is production", () => {
      const prevNodeEnv = process.env.NODE_ENV;
      const prevDevAuth = process.env.ENABLE_DEV_AUTH;

      try {
        (process.env as Record<string, string | undefined>).NODE_ENV =
          "production";
        process.env.ENABLE_DEV_AUTH = "true";
        expect(isDevAuthEnabled()).toBe(false);
      } finally {
        (process.env as Record<string, string | undefined>).NODE_ENV =
          prevNodeEnv;
        process.env.ENABLE_DEV_AUTH = prevDevAuth;
      }
    });
  });

  describe("PostgreSQL schema & seed integrity", () => {
    it("connects to PostgreSQL and verifies seeded social graph", async () => {
      const users = await prisma.user.findMany({
        where: {
          id: { in: ["user_ming", "user_hua", "user_mei", "user_wei"] },
        },
      });
      expect(users).toHaveLength(4);

      // Verify bidirectional friendship edges (3 pairs = 6 directed rows)
      const friendshipCount = await prisma.friendship.count();
      expect(friendshipCount).toBeGreaterThanOrEqual(6);

      // Verify provider GIN array query works in PostgreSQL
      const zhubeiPlumbers = await prisma.providerProfile.findMany({
        where: {
          status: "ACTIVE",
          categories: { has: "plumbing_electrical" },
          serviceAreas: { has: "新竹縣竹北市" },
        },
      });
      expect(zhubeiPlumbers.length).toBeGreaterThanOrEqual(1);
      expect(zhubeiPlumbers[0]?.name).toContain("陳師傅");
    });
  });
});
