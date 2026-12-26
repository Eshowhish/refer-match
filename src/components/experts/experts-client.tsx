"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { EndorsementTier } from "@prisma/client";
import {
  Search,
  MapPin,
  Share2,
  Sparkles,
  X,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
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

function getRelationText(item: ProviderSearchResultDTO): string {
  if (item.isMe) return "我的專長名片";
  if (item.degree === 0) return "我推薦的口袋名單";
  if (item.isSelfExpert) {
    return item.degree === 1
      ? "好友本人專長"
      : `透過 ${item.connectorNames[0]} 認識`;
  }
  return item.degree === 1
    ? `好友 ${item.connectorNames[0]} 推薦`
    : `${item.connectorNames.join(" → ")} 推薦`;
}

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
  const [selectedExpert, setSelectedExpert] =
    useState<ProviderSearchResultDTO | null>(null);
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
  const firstRenderRef = useRef(true);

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

  // 300ms Debounced Instant Search
  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (keyword.trim() === initialKeyword.trim()) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (initialCategory) params.set("category", initialCategory);
      if (initialArea) params.set("area", initialArea);
      if (keyword.trim()) params.set("q", keyword.trim());
      const qs = params.toString();
      router.replace(qs ? `/experts?${qs}` : "/experts");
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword, initialCategory, initialArea, initialKeyword, router]);

  function handleUnlock(providerId: string) {
    setUnlockingId(providerId);
    startTransition(async () => {
      const res = await unlockProviderAction(providerId);
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        setUnlockingId(null);
        return;
      }
      setSelectedExpert(null);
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
    <div className="flex flex-1 flex-col gap-3.5 pb-24">
      <Toast toast={toast} onClear={() => setToast(null)} />

      {/* Search Bar + Nearby Toggle */}
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜尋專長或名字（即時篩選）"
              className="h-11 w-full rounded-2xl border border-slate-200 bg-white pr-10 pl-10 text-sm outline-none focus:border-teal-600"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => setKeyword("")}
                aria-label="清除搜尋"
                className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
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
                "inline-flex h-11 shrink-0 items-center gap-1 rounded-2xl border px-3.5 text-xs font-semibold transition active:scale-95",
                initialArea === userRegion
                  ? "border-teal-700 bg-teal-50 text-teal-800"
                  : "border-slate-200 bg-white text-slate-600"
              )}
            >
              <MapPin className="h-4 w-4" />
              附近
            </button>
          )}
        </div>

        {/* Horizontal Category Chips (No scrollbar + right fade hint) */}
        <div className="relative">
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-0.5 py-1 pr-8">
            <button
              type="button"
              onClick={() => updateFilters({ category: "" })}
              className={cn(
                "h-9 shrink-0 rounded-full border px-4 text-xs font-medium transition active:scale-95",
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
                  "h-9 shrink-0 rounded-full border px-4 text-xs font-medium transition active:scale-95",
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
                  "h-9 shrink-0 rounded-full border px-4 text-xs font-medium transition active:scale-95",
                  initialCategory === custom
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-teal-200 bg-teal-50 text-teal-800"
                )}
              >
                #{custom}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute top-0 right-0 h-full w-8 bg-gradient-to-l from-[#faf7f2] to-transparent dark:from-[#0b1220]" />
        </div>
      </div>

      {/* Count Subtitle */}
      <div className="px-0.5 text-xs font-medium text-slate-400">
        共 {results.length} 位熟人專家 · 點擊卡片查看完整評價
      </div>

      {/* Readable, Whole-Card Tappable Expert List */}
      {results.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <Image
            src="/icons/refermatch-icon-512.png"
            alt="小牽"
            width={56}
            height={56}
            className="rounded-full ring-4 ring-amber-100/70 dark:ring-teal-900/40"
          />
          <p className="text-base font-bold text-slate-800">
            熟人圈目前還沒有符合的好手
          </p>
          <p className="text-sm text-slate-500">
            別擔心，讓小牽幫你發張卡問問 LINE 好友！
          </p>
          <button
            type="button"
            onClick={() => {
              setCreatedShare(null);
              setShowAskSheet(true);
            }}
            className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-95"
          >
            <Share2 className="h-4 w-4" />
            發需求給 LINE 好友
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((item) => (
            <button
              key={item.providerId}
              type="button"
              onClick={() => setSelectedExpert(item)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-2xs transition hover:border-teal-500 active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <Avatar name={item.name} size="lg" />
                <div className="min-w-0 space-y-1.5">
                  <div className="truncate text-base font-bold text-slate-900">
                    {item.name}
                  </div>
                  <div className="text-xs font-semibold text-teal-700">
                    {getRelationText(item)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.categories.slice(0, 2).map((cat) => (
                      <span
                        key={cat}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                      >
                        {getCategoryLabel(cat)}
                      </span>
                    ))}
                    {item.serviceAreas.slice(0, 1).map((area) => (
                      <span
                        key={area}
                        className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-500"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                  {item.comment && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                      「{item.comment}」
                    </p>
                  )}
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
            </button>
          ))}
        </div>
      )}

      {/* Floating Ask Friends CTA (Safe-Area Aware) */}
      <div className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-30 -translate-x-1/2">
        <button
          type="button"
          onClick={() => {
            setCreatedShare(null);
            setShowAskSheet(true);
          }}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 active:scale-95 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <Sparkles className="h-4 w-4 text-amber-400 dark:text-amber-200" />
          找不到？請好友幫找
        </button>
      </div>

      {/* Expert Detail Bottom Sheet (Progressive Disclosure) */}
      <BottomSheet
        open={Boolean(selectedExpert)}
        title="專家詳情"
        onClose={() => setSelectedExpert(null)}
      >
        {selectedExpert && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <Avatar name={selectedExpert.name} size="lg" />
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900">
                  {selectedExpert.name}
                </h3>
                <div className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {getRelationText(selectedExpert)}
                  {selectedExpert.networkEndorsementCount > 1 &&
                    ` · 共 ${selectedExpert.networkEndorsementCount} 人背書`}
                </div>
              </div>
            </div>

            {!selectedExpert.isMe && !selectedExpert.isSelfExpert && (
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                  {selectedExpert.tier === EndorsementTier.PERSONALLY_HIRED
                    ? "★ 推薦人親自雇用過"
                    : "推薦人認識但尚未雇用"}
                </span>
                {!selectedExpert.hasPhone && !selectedExpert.hasLineContact && (
                  <span className="inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                    🤝 由推薦人協助牽線
                  </span>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500">
                專長與服務地區
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedExpert.categories.map((cat) => (
                  <span
                    key={cat}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {getCategoryLabel(cat)}
                  </span>
                ))}
                {selectedExpert.serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>

            {selectedExpert.comment && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500">
                  熟人真實評語
                </div>
                <p className="rounded-2xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                  「{selectedExpert.comment}」
                </p>
              </div>
            )}

            <div className="pt-2">
              {selectedExpert.isMe ? (
                <Link
                  href="/profile"
                  className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 text-sm font-semibold text-white dark:bg-teal-600"
                >
                  管理我的專長名片
                </Link>
              ) : selectedExpert.degree === 0 ? (
                <Link
                  href="/pocket"
                  className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 text-sm font-semibold text-white dark:bg-teal-600"
                >
                  在我的口袋名單中管理
                </Link>
              ) : selectedExpert.unlockedPassCode ? (
                <Link
                  href={`/pass/${selectedExpert.unlockedPassCode}`}
                  className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-emerald-600 text-sm font-semibold text-white"
                >
                  查看已解鎖聯絡方式與引薦憑證 →
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={
                    isPending && unlockingId === selectedExpert.providerId
                  }
                  onClick={() => handleUnlock(selectedExpert.providerId)}
                  className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-teal-700 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-[0.98] disabled:opacity-60"
                >
                  {isPending && unlockingId === selectedExpert.providerId
                    ? "產生熟人引薦憑證中..."
                    : !selectedExpert.hasPhone && !selectedExpert.hasLineContact
                      ? "請推薦人協助牽線介紹"
                      : "取得聯絡方式與熟人引薦憑證"}
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Quick Post Request Bottom Sheet */}
      <BottomSheet
        open={showAskSheet}
        title="發需求請 LINE 好友幫找"
        onClose={() => setShowAskSheet(false)}
      >
        {createdShare ? (
          <div className="space-y-4 py-2 text-center">
            <p className="text-base font-bold text-slate-900">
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
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#06C755] text-sm font-semibold text-white hover:bg-[#05b34c] active:scale-[0.98]"
            >
              <Share2 className="h-4 w-4" />
              用 LINE 傳送需求卡片
            </button>
            <button
              type="button"
              onClick={() => setShowAskSheet(false)}
              className="min-h-10 text-xs font-medium text-slate-400"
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
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800"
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
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800"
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
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-600"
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
              className="min-h-12 w-full rounded-2xl bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800 active:scale-[0.98] disabled:opacity-60"
            >
              {isPending ? "建立中..." : "發出需求"}
            </button>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
