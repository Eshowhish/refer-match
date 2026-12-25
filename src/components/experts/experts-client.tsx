"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, MapPin, Share2, ArrowLeft, Sparkles } from "lucide-react";
import type { ProviderSearchResultDTO } from "@/server/dto/search.dto";
import {
  SERVICE_AREA_GROUPS,
  SERVICE_CATEGORIES,
  getCategoryLabel,
} from "@/lib/taxonomy";
import { unlockProviderAction } from "@/app/(main)/actions";
import { createRequestCardAction } from "@/app/(main)/requests/actions";
import { shareRequestCardViaLine } from "@/lib/liff-share";
import { Avatar } from "@/components/ui/avatar";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Toast, type ToastState } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function ExpertsClient({
  results,
  initialCategory,
  initialArea,
  initialKeyword,
  userRegion,
}: {
  results: ProviderSearchResultDTO[];
  initialCategory: string;
  initialArea: string;
  initialKeyword: string;
  userRegion: string | null;
}) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showAskSheet, setShowAskSheet] = useState(false);

  // Quick request form state
  const [reqCategory, setReqCategory] = useState<string>(
    initialCategory || SERVICE_CATEGORIES[0].id
  );
  const [reqCustomCat, setReqCustomCat] = useState("");
  const [reqArea, setReqArea] = useState<string>(
    initialArea || userRegion || "新竹縣竹北市"
  );
  const [reqDesc, setReqDesc] = useState("");
  const [createdShare, setCreatedShare] = useState<{
    token: string;
    categoryLabel: string;
    area: string;
    desc: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  function updateFilters(next: {
    category?: string;
    area?: string;
    q?: string;
  }) {
    const params = new URLSearchParams();
    const cat = next.category !== undefined ? next.category : initialCategory;
    const area = next.area !== undefined ? next.area : initialArea;
    const q = next.q !== undefined ? next.q : keyword;

    if (cat) params.set("category", cat);
    if (area) params.set("area", area);
    if (q.trim()) params.set("q", q.trim());

    const qs = params.toString();
    router.replace(qs ? `/experts?${qs}` : "/experts");
  }

  function handleUnlock(providerId: string) {
    setUnlockingId(providerId);
    startTransition(async () => {
      const res = await unlockProviderAction(providerId);
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        setUnlockingId(null);
        return;
      }
      router.push(`/pass/${res.passCode}`);
    });
  }

  function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    const effectiveCat = reqCategory === "__custom__" ? reqCustomCat : reqCategory;
    startTransition(async () => {
      const res = await createRequestCardAction({
        category: effectiveCat,
        serviceArea: reqArea,
        description: reqDesc,
      });
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        return;
      }
      setCreatedShare({
        token: res.data.shareToken,
        categoryLabel: getCategoryLabel(effectiveCat),
        area: reqArea,
        desc: reqDesc,
      });
      setReqDesc("");
    });
  }

  const customCatsInResults = Array.from(
    new Set([
      ...results.flatMap((r) => r.categories),
      ...(initialCategory ? [initialCategory] : []),
    ])
  ).filter((c) => !SERVICE_CATEGORIES.some((p) => p.id === c));

  return (
    <div className="flex flex-1 flex-col gap-4 pb-20">
      <Toast toast={toast} onClear={() => setToast(null)} />

      {/* Minimal Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            aria-label="返回首頁"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-lg font-bold text-slate-900">找專家</h1>
        </div>
        <span className="text-xs text-slate-400">{results.length} 位熟人專家</span>
      </div>

      {/* Compact Filter Bar */}
      <div className="space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilters({ q: keyword });
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜尋專長或名字..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm outline-none focus:border-teal-600"
            />
          </div>
          {userRegion && (
            <button
              type="button"
              onClick={() =>
                updateFilters({
                  area: initialArea === userRegion ? "" : userRegion,
                })
              }
              className={cn(
                "inline-flex shrink-0 items-center gap-1 rounded-2xl border px-3 text-xs font-semibold transition",
                initialArea === userRegion
                  ? "border-teal-700 bg-teal-50 text-teal-800"
                  : "border-slate-200 bg-white text-slate-600"
              )}
            >
              <MapPin className="h-3.5 w-3.5" />
              附近
            </button>
          )}
        </form>

        {/* Horizontal Category Chips */}
        <div className="flex gap-1.5 overflow-x-auto px-0.5 py-1">
          <button
            type="button"
            onClick={() => updateFilters({ category: "" })}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              !initialCategory
                ? "border-slate-900 bg-slate-900 text-white dark:border-teal-600 dark:bg-teal-600"
                : "border-slate-200 bg-white text-slate-600"
            )}
          >
            全部
          </button>
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateFilters({ category: cat.id })}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                initialCategory === cat.id
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-slate-200 bg-white text-slate-600"
              )}
            >
              {cat.label}
            </button>
          ))}
          {customCatsInResults.map((custom) => (
            <button
              key={custom}
              type="button"
              onClick={() => updateFilters({ category: custom })}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
                initialCategory === custom
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-teal-200 bg-teal-50 text-teal-800"
              )}
            >
              #{custom}
            </button>
          ))}
        </div>
      </div>

      {/* Minimal Expert Cards */}
      {results.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            熟人圈目前沒有符合的專家
          </p>
          <p className="text-xs text-slate-500">
            發個需求給 LINE 好友，讓大家幫你介紹
          </p>
          <button
            type="button"
            onClick={() => {
              setCreatedShare(null);
              setShowAskSheet(true);
            }}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Share2 className="h-3.5 w-3.5" />
            發需求給 LINE 好友
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((item) => {
            const relationText = item.isMe
              ? "我的專長名片"
              : item.isSelfExpert
                ? item.degree === 1
                  ? "好友本人專長"
                  : `透過 ${item.connectorNames[0]} 認識`
                : item.degree === 1
                  ? `好友 ${item.connectorNames[0]} 推薦`
                  : `${item.connectorNames.join(" → ")} 推薦`;

            return (
              <article
                key={item.providerId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <Avatar name={item.name} />
                  <div className="min-w-0 space-y-1">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-medium text-teal-700">
                      {relationText}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.categories.slice(0, 2).map((cat) => (
                        <span
                          key={cat}
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {getCategoryLabel(cat)}
                        </span>
                      ))}
                      {item.serviceAreas.slice(0, 1).map((area) => (
                        <span
                          key={area}
                          className="rounded-md bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-500"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                    {item.comment && (
                      <p className="line-clamp-1 text-xs text-slate-500">
                        「{item.comment}」
                      </p>
                    )}
                  </div>
                </div>

                {item.isMe ? (
                  <Link
                    href="/profile"
                    className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    管理
                  </Link>
                ) : item.unlockedPassCode ? (
                  <Link
                    href={`/pass/${item.unlockedPassCode}`}
                    className="shrink-0 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
                  >
                    看聯絡
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={isPending && unlockingId === item.providerId}
                    onClick={() => handleUnlock(item.providerId)}
                    className="shrink-0 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {isPending && unlockingId === item.providerId
                      ? "..."
                      : "聯絡"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Floating Ask Friends CTA */}
      <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
        <button
          type="button"
          onClick={() => {
            setCreatedShare(null);
            setShowAskSheet(true);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-xs font-semibold text-white shadow-lg transition hover:bg-slate-800 active:scale-95"
        >
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          找不到？發需求請好友幫找
        </button>
      </div>

      {/* Quick Post Request Bottom Sheet */}
      <BottomSheet
        open={showAskSheet}
        title="發需求請 LINE 好友幫找"
        onClose={() => setShowAskSheet(false)}
      >
        {createdShare ? (
          <div className="space-y-4 py-2 text-center">
            <p className="text-sm font-bold text-slate-900">
              需求已建立！現在傳給 LINE 好友吧
            </p>
            <button
              type="button"
              onClick={() => {
                void shareRequestCardViaLine({
                  shareToken: createdShare.token,
                  categoryLabel: createdShare.categoryLabel,
                  serviceArea: createdShare.area,
                  description: createdShare.desc,
                });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#06C755] py-3.5 text-sm font-semibold text-white hover:bg-[#05b34c]"
            >
              <Share2 className="h-4 w-4" />
              用 LINE 傳送需求卡片
            </button>
            <button
              type="button"
              onClick={() => setShowAskSheet(false)}
              className="text-xs font-medium text-slate-400"
            >
              稍後再傳（已同步顯示在好友的「找案子」）
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreateRequest} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
                <option value="__custom__">＋ 自訂領域...</option>
              </select>

              <select
                value={reqArea}
                onChange={(e) => setReqArea(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
              >
                {SERVICE_AREA_GROUPS.map((g) => (
                  <optgroup key={g.city} label={g.city}>
                    {g.districts.map((d) => {
                      const full = `${g.city}${d}`;
                      return (
                        <option key={full} value={full}>
                          {full}
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
            </div>

            {reqCategory === "__custom__" && (
              <input
                type="text"
                required
                value={reqCustomCat}
                onChange={(e) => setReqCustomCat(e.target.value)}
                placeholder="輸入需求領域（例：平面設計、寵物美容）"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            )}

            <textarea
              required
              rows={3}
              value={reqDesc}
              onChange={(e) => setReqDesc(e.target.value)}
              placeholder="一句話說明需求（例：竹北浴室漏水，這週想找師傅來看）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {isPending ? "建立中..." : "發出需求"}
            </button>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
