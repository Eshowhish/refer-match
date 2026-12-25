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
  viewportFit: "cover",
  themeColor: "#0f766e",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("refermatch-theme")||"system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const liffId = process.env.NEXT_PUBLIC_LIFF_ID?.trim() || null;

  return (
    <html lang="zh-TW" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-slate-100 text-slate-900">
        <LiffAutoLogin
          isAuthenticated={Boolean(session?.user?.id)}
          liffId={liffId}
        />
        <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-slate-50 shadow-sm">
          {children}
        </div>
      </body>
    </html>
  );
}
