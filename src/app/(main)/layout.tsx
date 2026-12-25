import Link from "next/link";
import Image from "next/image";
import { Bell } from "lucide-react";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { notificationService } from "@/server/services/notification.service";
import { Avatar } from "@/components/ui/avatar";
import { SettingsSheetButton } from "@/components/settings/settings-sheet-button";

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
          select: { displayName: true },
        }),
        notificationService.getUnreadCount(session.user.id),
      ])
    : [null, 0];

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white/90 px-4 py-3 backdrop-blur">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/icons/refermatch-icon-512.png"
            alt="ReferMatch"
            width={30}
            height={30}
            className="rounded-lg"
          />
          <span className="text-sm font-bold tracking-tight text-slate-900">
            ReferMatch
          </span>
        </Link>

        {currentUser ? (
          <div className="flex items-center gap-1">
            <SettingsSheetButton />
            <Link
              href="/notifications"
              aria-label="通知"
              className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </Link>
            <Link
              href="/profile"
              aria-label="個人檔案"
              className="flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 transition hover:bg-slate-100"
            >
              <Avatar name={currentUser.displayName} size="sm" />
              <span className="max-w-20 truncate text-xs font-medium text-slate-700">
                {currentUser.displayName}
              </span>
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <SettingsSheetButton />
            <Link
              href="/login"
              className="rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              登入
            </Link>
          </div>
        )}
      </header>

      <main className="flex flex-1 flex-col px-4 py-5">{children}</main>
    </>
  );
}
