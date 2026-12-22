import type { Metadata, Viewport } from "next";
import { auth } from "@/server/auth";
import { LiffAutoLogin } from "@/components/liff/liff-auto-login";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReferMatch｜熟人推薦技能媒合",
  description: "從一度與二度熟人口袋名單找到值得信賴的在地好師傅",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0f766e",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html lang="zh-TW">
      <body className="min-h-dvh bg-slate-100 text-slate-900">
        <LiffAutoLogin isAuthenticated={Boolean(session?.user?.id)} />
        <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-slate-50 shadow-sm">
          {children}
        </div>
      </body>
    </html>
  );
}
