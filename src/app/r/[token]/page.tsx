import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { providerService } from "@/server/services/provider.service";
import { getCategoryLabel } from "@/lib/taxonomy";
import { PublicRequestActions } from "@/components/requests/public-request-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const card = await requestCardService.getPublicRequestCard(token);

  if (!card) {
    return { title: "找不到此求推薦卡｜ReferMatch" };
  }

  const catLabel = getCategoryLabel(card.category);
  const title = `${card.seeker.displayName} 正在${card.serviceArea}找「${catLabel}」好師傅｜ReferMatch`;
  const description = `${card.description} — 有認識值得信賴的師傅嗎？免裝 App 直接推薦或幫轉傳！`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

export default async function PublicRequestCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ via?: string }>;
}) {
  const { token } = await params;
  const { via } = await searchParams;
  const session = await auth();

  const card = await requestCardService.getPublicRequestCard(
    token,
    session?.user?.id,
    via
  );

  if (!card) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-base font-bold text-slate-900">
            找不到此求推薦卡
          </h1>
          <Link
            href="/"
            className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
          >
            前往 ReferMatch 首頁
          </Link>
        </div>
      </main>
    );
  }

  const myPocketList =
    session?.user?.id && !card.isOwner
      ? await providerService.listPocketList(session.user.id)
      : [];

  const callbackUrl = via ? `/r/${token}?via=${encodeURIComponent(via)}` : `/r/${token}`;

  return (
    <main className="flex flex-1 flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-xs font-bold text-teal-800">
          ReferMatch 熟人求推薦卡
        </Link>
        {card.viaUser && (
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
            經好友 {card.viaUser.displayName} 轉傳
          </span>
        )}
      </div>

      {/* Request Summary Card */}
      <section className="space-y-3 rounded-2xl border border-teal-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-semibold text-white">
            {getCategoryLabel(card.category)}
          </span>
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
            {card.serviceArea}
          </span>
        </div>

        <h1 className="text-lg font-bold leading-snug text-slate-900">
          {card.seeker.displayName} 正在找值得信賴的師傅
        </h1>

        <p className="rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
          {card.description}
        </p>
      </section>

      {/* Action Area */}
      {card.status === "CLOSED" ? (
        <div className="rounded-2xl bg-slate-100 p-5 text-center text-sm font-medium text-slate-600">
          此求推薦卡已結案，感謝大家的熱心協助！
        </div>
      ) : card.isOwner ? (
        <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-center">
          <p className="text-xs font-semibold text-amber-900">
            這是你自己發起的求推薦卡（預覽模式）
          </p>
          <p className="text-[11px] text-amber-800">
            請將此網址分享至 LINE 給好友，對方打開後就能直接推薦或幫你轉傳！
          </p>
          <Link
            href="/requests"
            className="inline-block rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs"
          >
            返回我的求推薦卡管理
          </Link>
        </div>
      ) : session?.user?.id ? (
        <PublicRequestActions
          shareToken={card.shareToken}
          seekerName={card.seeker.displayName}
          category={card.category}
          serviceArea={card.serviceArea}
          viaUserId={card.viaUser?.id}
          myPocketList={myPocketList}
        />
      ) : (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-center">
          <p className="text-xs leading-relaxed text-slate-600">
            免下載 App！登入後即可 30 秒推薦認識的好師傅，或幫{" "}
            {card.seeker.displayName} 轉傳給朋友。
          </p>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
            className="block w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800"
          >
            快速登入並幫忙推薦 / 轉傳 →
          </Link>
        </div>
      )}
    </main>
  );
}
