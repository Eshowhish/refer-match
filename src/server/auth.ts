import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Line from "next-auth/providers/line";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/server/db";
import { isDevAuthEnabled } from "@/lib/env";
import { lineMessagingService } from "@/server/services/line-messaging.service";

const providers: NextAuthConfig["providers"] = [];

if (process.env.AUTH_LINE_ID && process.env.AUTH_LINE_SECRET) {
  providers.push(
    Line({
      clientId: process.env.AUTH_LINE_ID,
      clientSecret: process.env.AUTH_LINE_SECRET,
      checks: ["pkce", "state"],
      authorization: {
        params: {
          scope: "openid profile",
        },
      },
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          displayName: profile.name ?? "LINE 用戶",
          email: profile.email ?? null,
          image: profile.picture ?? null,
          lineUserId: profile.sub,
        };
      },
    })
  );
}

// LIFF seamless auto-login provider (verified server-side against LINE OAuth verify API)
if (process.env.AUTH_LINE_ID) {
  providers.push(
    Credentials({
      id: "liff",
      name: "LINE LIFF",
      credentials: {
        idToken: { label: "LIFF ID Token", type: "text" },
      },
      async authorize(credentials) {
        const idToken =
          typeof credentials?.idToken === "string" ? credentials.idToken : "";
        if (!idToken) return null;

        const verified = await lineMessagingService.verifyLiffIdToken(idToken);
        if (!verified) return null;

        // 1. Find existing user by lineUserId
        let user = await prisma.user.findUnique({
          where: { lineUserId: verified.sub },
          select: { id: true, displayName: true, email: true, image: true },
        });

        // 2. Fallback: find user who previously signed in via Web LINE OAuth Account
        if (!user) {
          const existingAccount = await prisma.account.findUnique({
            where: {
              provider_providerAccountId: {
                provider: "line",
                providerAccountId: verified.sub,
              },
            },
            select: {
              user: {
                select: { id: true, displayName: true, email: true, image: true },
              },
            },
          });

          if (existingAccount?.user) {
            user = await prisma.user.update({
              where: { id: existingAccount.user.id },
              data: {
                lineUserId: verified.sub,
                image: verified.picture ?? existingAccount.user.image,
              },
              select: { id: true, displayName: true, email: true, image: true },
            });
          }
        }

        // 3. Create brand-new user + linked LINE account
        if (!user) {
          user = await prisma.user.create({
            data: {
              name: verified.name,
              displayName: verified.name,
              email: verified.email,
              image: verified.picture,
              lineUserId: verified.sub,
              accounts: {
                create: {
                  type: "oidc",
                  provider: "line",
                  providerAccountId: verified.sub,
                },
              },
            },
            select: { id: true, displayName: true, email: true, image: true },
          });
        }

        return {
          id: user.id,
          name: user.displayName,
          email: user.email,
          image: user.image,
        };
      },
    })
  );
}

if (isDevAuthEnabled()) {
  providers.push(
    Credentials({
      id: "dev-mock",
      name: "Dev Mock Login",
      credentials: {
        userId: { label: "User ID", type: "text" },
      },
      async authorize(credentials) {
        if (!isDevAuthEnabled()) return null;
        const userId =
          typeof credentials?.userId === "string" ? credentials.userId : "";
        if (!userId) return null;

        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, displayName: true, email: true, image: true },
        });
        if (!user) return null;

        return {
          id: user.id,
          name: user.displayName,
          email: user.email,
          image: user.image,
        };
      },
    })
  );
}

export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers,
  events: {
    async createUser({ user }) {
      if (user.id && user.name) {
        await prisma.user.update({
          where: { id: user.id },
          data: { displayName: user.name },
        });
      }
    },
    async linkAccount({ user, account }) {
      if (user.id && account.provider === "line" && account.providerAccountId) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lineUserId: account.providerAccountId },
        });
      }
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && typeof token.userId === "string") {
        session.user.id = token.userId;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
