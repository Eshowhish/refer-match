import Link from "next/link";
import Image from "next/image";
import { Search, Briefcase, UserPlus } from "lucide-react";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { requestCardService } from "@/server/services/request-card.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
        <Image
          src="/icons/refermatch-icon-512.png"
          alt="小牽"
          width={80}
          height={80}
          priority
          className="rounded-full shadow-sm"
        />
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            嗨！我是小牽，你的熟人小幫手
          </h1>
          <p className="text-xs text-slate-500">
            只看好友圈的真實口碑，幫你把放心好手牽在一起
          </p>
        </div>
        <Link
          href="/login"
          className="w-full max-w-xs rounded-2xl bg-[#06C755] py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#05b34c]"
        >
          使用 LINE 登入
        </Link>
      </div>
    );
  }

  const [user, networkJobs] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { displayName: true },
    }),
    requestCardService.listNetworkJobs(session.user.id, 20),
  ]);

  const openJobsCount = networkJobs.length;

  return (
    <div className="flex flex-1 flex-col justify-center gap-7 py-6">
      <div className="flex flex-col items-center text-center">
        <Image
          src="/icons/refermatch-icon-512.png"
          alt="小牽"
          width={64}
          height={64}
          priority
          className="mb-3 rounded-full shadow-xs ring-4 ring-amber-100/80 dark:ring-teal-900/40"
        />
        <p className="text-xs font-medium text-slate-500">
          嗨，{user?.displayName ?? "朋友"} 👋
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
          今天想請小牽幫什麼忙？
        </h1>
      </div>

      {/* Dual-Entry Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Link
          href="/experts"
          className="group flex aspect-[4/5] flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-xs transition hover:border-teal-500 hover:shadow-md active:scale-[0.98]"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 transition group-hover:bg-teal-700 group-hover:text-white">
            <Search className="h-7 w-7" />
          </span>
          <div className="space-y-1">
            <div className="text-lg font-bold text-slate-900">找專家</div>
            <p className="text-xs text-slate-500">搜熟人・發需求</p>
          </div>
        </Link>

        <Link
          href="/jobs"
          className="group relative flex aspect-[4/5] flex-col items-center justify-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 text-center shadow-xs transition hover:border-amber-500 hover:shadow-md active:scale-[0.98]"
        >
          {openJobsCount > 0 && (
            <span className="absolute top-3.5 right-3.5 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {openJobsCount}
            </span>
          )}
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 transition group-hover:bg-amber-500 group-hover:text-white">
            <Briefcase className="h-7 w-7" />
          </span>
          <div className="space-y-1">
            <div className="text-lg font-bold text-slate-900">找案子</div>
            <p className="text-xs text-slate-500">自薦・推熟人</p>
          </div>
        </Link>
      </div>

      <div className="flex justify-center">
        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-800"
        >
          <UserPlus className="h-3.5 w-3.5" />
          設定我的專長・邀請 LINE 好友
        </Link>
      </div>
    </div>
  );
}
