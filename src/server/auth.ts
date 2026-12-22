import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Line from "next-auth/providers/line";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/server/db";
import { isDevAuthEnabled } from "@/lib/env";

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
