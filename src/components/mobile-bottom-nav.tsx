"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, BookmarkCheck, Share2, User } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "找師傅", icon: Search },
  { href: "/pocket", label: "口袋名單", icon: BookmarkCheck },
  { href: "/requests", label: "求推薦", icon: Share2 },
  { href: "/profile", label: "我的", icon: User },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="主導覽列"
      className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium transition-colors",
                  isActive
                    ? "text-teal-700"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
