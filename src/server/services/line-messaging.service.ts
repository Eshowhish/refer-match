import { PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";

export interface VerifiedLiffProfile {
  sub: string;
  name: string;
  picture: string | null;
  email: string | null;
}

type FetchLike = typeof fetch;

export class LineMessagingService {
  constructor(
    private readonly db: PrismaClient = defaultPrisma,
    private readonly fetchFn: FetchLike = fetch
  ) {}

  /**
   * Verifies a LIFF ID token against LINE's official verification endpoint.
   * Never trusts client-decoded JWT claims without server-side LINE verification.
   */
  async verifyLiffIdToken(
    idToken: string,
    clientIdOverride?: string
  ): Promise<VerifiedLiffProfile | null> {
    const clientId = clientIdOverride ?? process.env.AUTH_LINE_ID;
    if (!clientId || !idToken.trim()) {
      return null;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);

      const body = new URLSearchParams({
        id_token: idToken.trim(),
        client_id: clientId,
      });

      const res = await this.fetchFn("https://api.line.me/oauth2/v2.1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as {
        sub?: string;
        name?: string;
        picture?: string;
        email?: string;
      };

      if (!data.sub) return null;

      return {
        sub: data.sub,
        name: data.name?.trim() || "LINE 用戶",
        picture: data.picture ?? null,
        email: data.email ?? null,
      };
    } catch {
      return null;
    }
  }

  /**
   * Sends a best-effort LINE Official Account Push message to one or more internal User IDs.
   * Silently skips if LINE_MESSAGING_ACCESS_TOKEN is not configured or user has no lineUserId.
   */
  async pushTextToUsers(
    userIds: string[],
    text: string,
    accessTokenOverride?: string
  ): Promise<{ sent: number; skipped: number }> {
    const token = accessTokenOverride ?? process.env.LINE_MESSAGING_ACCESS_TOKEN;
    if (!token || userIds.length === 0) {
      return { sent: 0, skipped: userIds.length };
    }

    const uniqueIds = Array.from(new Set(userIds));
    const users = await this.db.user.findMany({
      where: { id: { in: uniqueIds } },
      select: {
        id: true,
        lineUserId: true,
        accounts: {
          where: { provider: "line" },
          select: { providerAccountId: true },
          take: 1,
        },
      },
    });

    let sent = 0;
    let skipped = 0;

    await Promise.all(
      users.map(async (u) => {
        const lineTargetId =
          u.lineUserId ?? u.accounts[0]?.providerAccountId ?? null;
        if (!lineTargetId) {
          skipped += 1;
          return;
        }

        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3500);

          const res = await this.fetchFn(
            "https://api.line.me/v2/bot/message/push",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                to: lineTargetId,
                messages: [{ type: "text", text }],
              }),
              signal: controller.signal,
            }
          );
          clearTimeout(timer);

          if (res.ok) {
            sent += 1;
          } else {
            skipped += 1;
          }
        } catch {
          skipped += 1;
        }
      })
    );

    return { sent, skipped };
  }
}

export const lineMessagingService = new LineMessagingService();
