import Link from "next/link";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";

export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const currentUser = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { displayName: true, pointsBalance: true },
      })
    : null;

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-sm font-bold text-white">
            R
          </span>
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900">
              ReferMatch
            </div>
            <div className="text-[11px] text-slate-500">熟人推薦技能媒合</div>
          </div>
        </Link>

        {currentUser ? (
          <Link
            href="/profile"
            className="flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800"
          >
            <span>{currentUser.displayName}</span>
            <span className="text-teal-600">· {currentUser.pointsBalance} 點</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            登入
          </Link>
        )}
      </header>

      <main className="flex-1 px-4 py-5">{children}</main>

      <MobileBottomNav />
    </>
  );
}
