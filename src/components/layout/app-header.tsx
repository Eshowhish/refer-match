"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowLeft, Bell } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { SettingsSheetButton } from "@/components/settings/settings-sheet-button";

const SUBPAGE_META: Record<string, { title: string; backHref: string }> = {
  "/experts": { title: "找專家", backHref: "/" },
  "/jobs": { title: "找案子", backHref: "/" },
  "/profile": { title: "我的", backHref: "/" },
  "/pocket": { title: "熟人推薦名單", backHref: "/profile" },
  "/requests": { title: "我的需求", backHref: "/jobs" },
  "/notifications": { title: "通知", backHref: "/" },
};

export function AppHeader({
  displayName,
  unreadCount,
}: {
  displayName: string | null;
  unreadCount: number;
}) {
  const pathname = usePathname();
  const subpage = SUBPAGE_META[pathname] ?? null;

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-100 bg-white/95 px-2.5 backdrop-blur">
      {subpage ? (
        <div className="flex items-center gap-1">
          <Link
            href={subpage.backHref}
            aria-label="返回"
            className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-base font-bold tracking-tight text-slate-900">
            {subpage.title}
          </h1>
        </div>
      ) : (
        <Link href="/" className="flex items-center gap-2 pl-1.5">
          <Image
            src="/icons/refermatch-icon-512.png"
            alt="ReferMatch"
            width={30}
            height={30}
            className="rounded-lg"
          />
          <span className="text-base font-bold tracking-tight text-slate-900">
            ReferMatch
          </span>
        </Link>
      )}

      {displayName ? (
        <div className="flex items-center">
          <SettingsSheetButton />
          <Link
            href="/notifications"
            aria-label="通知"
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#111c30]" />
            )}
          </Link>
          {pathname !== "/profile" && (
            <Link
              href="/profile"
              aria-label="個人檔案"
              className="flex h-11 items-center justify-center rounded-full px-1.5 transition hover:bg-slate-100 active:scale-95"
            >
              <Avatar name={displayName} size="sm" />
            </Link>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1 pr-1.5">
          <SettingsSheetButton />
          <Link
            href="/login"
            className="rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            登入
          </Link>
        </div>
      )}
    </header>
  );
}
