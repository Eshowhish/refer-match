"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Copy, Check, Share2, CheckCircle2 } from "lucide-react";
import type { RequestCardDTO } from "@/server/dto/request-card.dto";
import {
  SERVICE_AREA_GROUPS,
  SERVICE_CATEGORIES,
  getCategoryLabel,
} from "@/lib/taxonomy";
import {
  closeRequestCardAction,
  createRequestCardAction,
} from "@/app/(main)/requests/actions";

const STATUS_BADGE: Record<
  RequestCardDTO["status"],
  { label: string; className: string }
> = {
  OPEN: {
    label: "徵求推薦中",
    className: "bg-teal-50 text-teal-800",
  },
  MATCHED: {
    label: "已有熟人推薦",
    className: "bg-emerald-50 text-emerald-800",
  },
  CLOSED: {
    label: "已結案",
    className: "bg-slate-100 text-slate-500",
  },
};

export function RequestsClient({
  initialRequests,
  prefillCategory,
  prefillArea,
}: {
  initialRequests: RequestCardDTO[];
  prefillCategory?: string;
  prefillArea?: string;
}) {
  const isPrefillPreset = prefillCategory
    ? SERVICE_CATEGORIES.some((c) => c.id === prefillCategory)
    : true;
  const [showForm, setShowForm] = useState(
    initialRequests.length === 0 || Boolean(prefillCategory || prefillArea)
  );
  const [category, setCategory] = useState<string>(
    prefillCategory
      ? isPrefillPreset
        ? prefillCategory
        : "__custom__"
      : SERVICE_CATEGORIES[0].id
  );
  const [customCategory, setCustomCategory] = useState<string>(
    prefillCategory && !isPrefillPreset ? prefillCategory : ""
  );
  const [serviceArea, setServiceArea] = useState<string>(
    prefillArea ?? "新竹縣竹北市"
  );
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const effectiveCategory =
        category === "__custom__" ? customCategory : category;
      const res = await createRequestCardAction({
        category: effectiveCategory,
        serviceArea,
        description,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDescription("");
      setShowForm(false);
    });
  }

  function handleClose(requestId: string) {
    startTransition(async () => {
      await closeRequestCardAction(requestId);
    });
  }

  async function handleCopy(token: string) {
    const fullUrl = `${window.location.origin}/r/${token}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2500);
    } catch {
      // Clipboard may be unavailable
    }
  }

  function handleLineShare(item: RequestCardDTO) {
    const fullUrl = `${window.location.origin}/r/${item.shareToken}`;
    const text = `幫個忙！我最近在「${item.serviceArea}」想找【${getCategoryLabel(item.category)}】的好師傅：${item.description}\n有認識推薦的師傅可以直接點這裡填寫或幫我轉傳：\n${fullUrl}`;
    const lineUrl = `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
    window.open(lineUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">LINE 求推薦卡</h1>
          <p className="text-xs text-slate-500">
            發卡片到 LINE 好友群，免裝 App 就能幫你推薦或轉傳
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            發求推薦卡
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-3.5 rounded-2xl border border-teal-200 bg-white p-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">建立求推薦卡</h2>
            {initialRequests.length > 0 && (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs text-slate-500"
              >
                取消
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                服務分類
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-teal-600"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
                <option value="__custom__">＋ 自訂其他服務...</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                服務地區
              </label>
              <select
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-teal-600"
              >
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
            </div>
          </div>

          {category === "__custom__" && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                自訂服務分類名稱
              </label>
              <input
                type="text"
                required
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="例：寵物美容、鋼琴調音、除蟲滅鼠"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">
              需求說明（會顯示在 LINE 分享卡片上）
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例：家裡主臥浴室馬桶底部滲水，想找竹北附近實在、這週能來看的水電師傅。"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {isPending ? "產生中..." : "產生 LINE 求推薦卡連結"}
          </button>
        </form>
      )}

      {initialRequests.length > 0 && (
        <div className="space-y-3">
          {initialRequests.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <article
                key={item.id}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                      {getCategoryLabel(item.category)}
                    </span>
                    <span className="rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-600">
                      {item.serviceArea}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-800">
                  {item.description}
                </p>

                {item.recommendations.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="text-[11px] font-bold text-emerald-900">
                      已收到的熟人推薦（{item.recommendations.length}）
                    </div>
                    {item.recommendations.map((rec, idx) => (
                      <div
                        key={`${rec.providerId}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900">
                            {rec.providerName}
                          </span>
                          <span className="ml-1.5 text-[11px] text-slate-500">
                            由 {rec.recommenderName} 推薦
                          </span>
                        </div>
                        <Link
                          href={`/?q=${encodeURIComponent(rec.providerName)}`}
                          className="shrink-0 font-semibold text-teal-700 hover:underline"
                        >
                          查看並解鎖 →
                        </Link>
                      </div>
                    ))}
                  </div>
                )}

                {item.status !== "CLOSED" && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleLineShare(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#06C755] px-3 py-2 text-xs font-semibold text-white hover:bg-[#05b34c]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      分享到 LINE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.shareToken)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedToken === item.shareToken ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-teal-700" />
                          已複製
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          複製連結
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <Link
                    href={`/r/${item.shareToken}`}
                    className="font-semibold text-teal-700 hover:underline"
                  >
                    預覽求推薦卡頁面 →
                  </Link>
                  {item.status !== "CLOSED" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleClose(item.id)}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-slate-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      標記結案
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
