import Link from "next/link";
import Image from "next/image";
import { Bell } from "lucide-react";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { notificationService } from "@/server/services/notification.service";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";

export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const [currentUser, unreadCount] = session?.user?.id
    ? await Promise.all([
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: { displayName: true, pointsBalance: true },
        }),
        notificationService.getUnreadCount(session.user.id),
      ])
    : [null, 0];

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/icons/refermatch-icon-512.png"
            alt="ReferMatch"
            width={32}
            height={32}
            className="rounded-xl shadow-2xs"
          />
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900">
              ReferMatch
            </div>
            <div className="text-[11px] text-slate-500">熟人推薦技能媒合</div>
          </div>
        </Link>

        {currentUser ? (
          <div className="flex items-center gap-2">
            <Link
              href="/notifications"
              aria-label="站內通知"
              className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/profile"
              className="flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800"
            >
              <span>{currentUser.displayName}</span>
              <span className="text-teal-600">
                · {currentUser.pointsBalance} 點
              </span>
            </Link>
          </div>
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
