import { describe, it, expect, afterAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { LineMessagingService } from "@/server/services/line-messaging.service";

const prisma = new PrismaClient();
const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("V1.5 LINE LIFF Verification & Messaging Push", () => {
  it("verifies valid LIFF ID tokens via LINE verify API and rejects invalid ones", async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      expect(url).toBe("https://api.line.me/oauth2/v2.1/verify");
      const body = String(init?.body ?? "");

      if (body.includes("id_token=valid-token")) {
        return new Response(
          JSON.stringify({
            sub: "U_line_test_123",
            name: "測試LINE用戶",
            picture: "https://example.com/avatar.png",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ error: "invalid_request" }), {
        status: 400,
      });
    };

    const svc = new LineMessagingService(prisma, mockFetch);

    const ok = await svc.verifyLiffIdToken("valid-token", "2013073582");
    expect(ok).toEqual({
      sub: "U_line_test_123",
      name: "測試LINE用戶",
      picture: "https://example.com/avatar.png",
      email: null,
    });

    const bad = await svc.verifyLiffIdToken("expired-token", "2013073582");
    expect(bad).toBeNull();
  });

  it("pushes LINE messages only to users with lineUserId and skips gracefully when unconfigured", async () => {
    const [lineUser, nonLineUser] = await Promise.all([
      prisma.user.create({
        data: {
          displayName: "有LINE用戶",
          lineUserId: "U_push_target_001",
        },
      }),
      prisma.user.create({
        data: {
          displayName: "無LINE用戶",
        },
      }),
    ]);
    createdUserIds.push(lineUser.id, nonLineUser.id);

    const sentPayloads: Array<{ to: string; text: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      expect(String(input)).toBe("https://api.line.me/v2/bot/message/push");
      const parsed = JSON.parse(String(init?.body ?? "{}")) as {
        to: string;
        messages: Array<{ text: string }>;
      };
      sentPayloads.push({
        to: parsed.to,
        text: parsed.messages[0]?.text ?? "",
      });
      return new Response("{}", { status: 200 });
    };

    const svc = new LineMessagingService(prisma, mockFetch);

    // Without access token: skips cleanly
    const noToken = await svc.pushTextToUsers(
      [lineUser.id, nonLineUser.id],
      "測試推播",
      ""
    );
    expect(noToken).toEqual({ sent: 0, skipped: 2 });

    // With access token: pushes to lineUser and skips nonLineUser
    const withToken = await svc.pushTextToUsers(
      [lineUser.id, nonLineUser.id],
      "你獲得 100 點感謝咖啡金！",
      "test-channel-access-token"
    );
    expect(withToken).toEqual({ sent: 1, skipped: 1 });
    expect(sentPayloads).toEqual([
      { to: "U_push_target_001", text: "你獲得 100 點感謝咖啡金！" },
    ]);
  });
});
