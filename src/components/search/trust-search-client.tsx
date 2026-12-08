"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EndorsementTier } from "@prisma/client";
import { Search, Lock, Unlock, ShieldCheck, Share2, UserPlus, MapPin } from "lucide-react";
import type { ProviderSearchResultDTO } from "@/server/dto/search.dto";
import {
  SERVICE_AREA_GROUPS,
  SERVICE_CATEGORIES,
  getCategoryLabel,
} from "@/lib/taxonomy";
import { unlockProviderAction } from "@/app/(main)/actions";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function TrustSearchClient({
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
  userRegion?: string | null;
}) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleUnlock(providerId: string) {
    setUnlockError(null);
    setUnlockingId(providerId);
    startTransition(async () => {
      const res = await unlockProviderAction(providerId);
      if (!res.ok) {
        setUnlockError(res.error);
        setUnlockingId(null);
        return;
      }
      router.push(`/pass/${res.passCode}`);
    });
  }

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
    router.replace(qs ? `/?${qs}` : "/");
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateFilters({ q: keyword });
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Panel */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜尋師傅名稱或自訂分類（例：陳師傅、寵物美容）"
              className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            搜尋
          </button>
        </form>

        {/* Area selector + My Region Quick Chip */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor="area-filter"
              className="shrink-0 text-xs font-semibold text-slate-600"
            >
              服務地區
            </label>
            <select
              id="area-filter"
              value={initialArea}
              onChange={(e) => updateFilters({ area: e.target.value })}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-teal-600"
            >
              <option value="">全部地區</option>
              {SERVICE_AREA_GROUPS.map((group) => (
                <optgroup key={group.city} label={group.city}>
                  {group.districts.map((district) => {
                    const full = `${group.city}${district}`;
                    return (
                      <option key={full} value={full}>
                        {full}
                      </option>
                    );
                  })}
                </optgroup>
              ))}
            </select>
            {userRegion && (
              <button
                type="button"
                onClick={() =>
                  updateFilters({
                    area: initialArea === userRegion ? "" : userRegion,
                  })
                }
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition",
                  initialArea === userRegion
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-teal-400"
                )}
              >
                <MapPin className="h-3 w-3" />
                我的地區
              </button>
            )}
          </div>
        </div>

        {/* Category pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => updateFilters({ category: "" })}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition",
              !initialCategory
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
            )}
          >
            全部服務
          </button>
          {SERVICE_CATEGORIES.map((cat) => {
            const active = initialCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateFilters({ category: cat.id })}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition",
                  active
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
                )}
              >
                {cat.label}
              </button>
            );
          })}
          {Array.from(
            new Set([
              ...results.flatMap((r) => r.categories),
              ...(initialCategory ? [initialCategory] : []),
            ])
          )
            .filter((c) => !SERVICE_CATEGORIES.some((p) => p.id === c))
            .map((customCat) => {
              const active = initialCategory === customCat;
              return (
                <button
                  key={customCat}
                  type="button"
                  onClick={() => updateFilters({ category: customCat })}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition",
                    active
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-teal-200 bg-teal-50/60 text-teal-800 hover:border-teal-400"
                  )}
                >
                  #{customCat}
                </button>
              );
            })}
        </div>
      </section>

      {/* Results Header */}
      {unlockError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {unlockError}
        </div>
      )}

      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-xs font-semibold text-slate-600">
          熟人信任圈搜尋結果（{results.length} 位）
        </h2>
        {(initialCategory || initialArea || initialKeyword) && (
          <button
            type="button"
            onClick={() => {
              setKeyword("");
              router.replace("/");
            }}
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            清除篩選
          </button>
        )}
      </div>

      {/* Results List */}
      {results.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm font-semibold text-slate-800">
            一度與二度熟人圈目前找不到符合條件的師傅
          </p>
          <p className="text-xs leading-relaxed text-slate-500">
            別急著盲找陌生評價！可以發一張「求推薦卡」到 LINE，或邀請更多好友互通口袋名單。
          </p>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-center">
            <Link
              href={(() => {
                const p = new URLSearchParams();
                if (initialCategory) p.set("category", initialCategory);
                if (initialArea) p.set("area", initialArea);
                const qs = p.toString();
                return qs ? `/requests?${qs}` : "/requests";
              })()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              發送 LINE 求推薦卡
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <UserPlus className="h-3.5 w-3.5" />
              邀請好友加入
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((item) => (
            <article
              key={item.providerId}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              {/* Trust Path Banner */}
              <div
                className={cn(
                  "flex items-center justify-between px-4 py-2 text-xs font-semibold",
                  item.degree === 1
                    ? "bg-teal-50 text-teal-900"
                    : "bg-sky-50 text-sky-900"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  {item.degree === 1
                    ? `一度好友 · ${item.connectorNames[0]} 推薦`
                    : `二度熟人 · ${item.connectorNames.join(" → ")} 推薦`}
                </span>
                {item.networkEndorsementCount > 1 && (
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold">
                    共 {item.networkEndorsementCount} 人背書
                  </span>
                )}
              </div>

              <div className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={item.name} size="sm" />
                    <h3 className="text-base font-bold text-slate-900">
                      {item.name}
                    </h3>
                  </div>
                  <span
                    className={
                      item.claimStatus === "CLAIMED"
                        ? "shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                        : "shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
                    }
                  >
                    {item.claimStatus === "CLAIMED" ? "已認領" : "待認領"}
                  </span>
                </div>

                {/* Tier & Categories & Areas */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={
                      item.tier === EndorsementTier.PERSONALLY_HIRED
                        ? "rounded-full bg-teal-100/70 px-2 py-0.5 text-[11px] font-semibold text-teal-900"
                        : "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    }
                  >
                    {item.tier === EndorsementTier.PERSONALLY_HIRED
                      ? "★ 親自雇用過"
                      : "認識但未雇用"}
                  </span>
                  {item.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {getCategoryLabel(cat)}
                    </span>
                  ))}
                  {item.serviceAreas.map((area) => (
                    <span
                      key={area}
                      className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {area}
                    </span>
                  ))}
                </div>

                {/* Comment */}
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                  「{item.comment}」
                </p>

                {/* Contact Unlock Footer */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    {item.isUnlockedByMe ? (
                      <>
                        <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                        已解鎖聯絡方式
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5 text-slate-400" />
                        {[
                          item.hasPhone ? "電話" : null,
                          item.hasLineContact ? "LINE" : null,
                        ]
                          .filter(Boolean)
                          .join(" / ") || "聯絡方式"}
                        解鎖後可見
                      </>
                    )}
                  </span>
                  {item.unlockedPassCode ? (
                    <Link
                      href={`/pass/${item.unlockedPassCode}`}
                      className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      查看引薦憑證 →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending && unlockingId === item.providerId}
                      onClick={() => handleUnlock(item.providerId)}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
                    >
                      {isPending && unlockingId === item.providerId
                        ? "解鎖中..."
                        : "解鎖並取得引薦卡"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
