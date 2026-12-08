"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { EndorsementTier } from "@prisma/client";
import { Share2, Copy, Check, Sparkles } from "lucide-react";
import type { PocketListItemDTO } from "@/server/dto/provider.dto";
import { getCategoryLabel } from "@/lib/taxonomy";
import {
  recommendExistingAction,
  recommendNewAction,
  recordForwardAction,
} from "@/app/r/[token]/actions";
import { cn } from "@/lib/utils";

export function PublicRequestActions({
  shareToken,
  seekerName,
  category,
  serviceArea,
  viaUserId,
  myPocketList,
}: {
  shareToken: string;
  seekerName: string;
  category: string;
  serviceArea: string;
  viaUserId?: string;
  myPocketList: PocketListItemDTO[];
}) {
  const [mode, setMode] = useState<"recommend" | "forward">("recommend");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [lineContact, setLineContact] = useState("");
  const [tier, setTier] = useState<EndorsementTier>(
    EndorsementTier.PERSONALLY_HIRED
  );
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [forwardPath, setForwardPath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRecommendExisting(providerId: string, providerName: string) {
    setError(null);
    startTransition(async () => {
      const res = await recommendExistingAction({
        shareToken,
        providerId,
        viaUserId,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccessMsg(
        `已將「${providerName}」推薦給 ${seekerName}！系統已自動建立熟人信任連結並通知對方。`
      );
    });
  }

  function handleRecommendNew(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await recommendNewAction({
        shareToken,
        viaUserId,
        name,
        phone,
        lineContact,
        tier,
        comment,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSuccessMsg(
        `已建立「${name}」名片並推薦給 ${seekerName}！同時也已收錄至你的口袋名單。`
      );
    });
  }

  function handleGenerateForward() {
    setError(null);
    startTransition(async () => {
      const res = await recordForwardAction(shareToken);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setForwardPath(res.data.forwardPath);
    });
  }

  async function handleCopyForward() {
    if (!forwardPath) return;
    const fullUrl = `${window.location.origin}${forwardPath}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable
    }
  }

  function handleLineForward() {
    if (!forwardPath) return;
    const fullUrl = `${window.location.origin}${forwardPath}`;
    const text = `幫我朋友 ${seekerName} 問一下！他在「${serviceArea}」想找【${getCategoryLabel(category)}】好師傅，你有認識推薦的嗎？\n${fullUrl}`;
    window.open(
      `https://line.me/R/msg/text/?${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  if (successMsg) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <Sparkles className="mx-auto h-6 w-6 text-emerald-700" />
        <p className="text-sm font-bold text-emerald-900">{successMsg}</p>
        <p className="text-xs text-emerald-700">
          未來對方順利完工並給予好評時，你將獲得感謝咖啡金點數！
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
        >
          回到 ReferMatch 首頁
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode("recommend")}
          className={cn(
            "rounded-lg py-2 text-xs font-semibold transition",
            mode === "recommend"
              ? "bg-white text-teal-800 shadow-2xs"
              : "text-slate-600"
          )}
        >
          推薦認識的師傅
        </button>
        <button
          type="button"
          onClick={() => setMode("forward")}
          className={cn(
            "rounded-lg py-2 text-xs font-semibold transition",
            mode === "forward"
              ? "bg-white text-teal-800 shadow-2xs"
              : "text-slate-600"
          )}
        >
          幫轉傳給朋友
        </button>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      {mode === "recommend" ? (
        <div className="space-y-4">
          {myPocketList.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-bold text-slate-800">
                從我的口袋名單一鍵推薦
              </h2>
              <div className="space-y-2">
                {myPocketList.map((item) => (
                  <div
                    key={item.endorsementId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900">
                        {item.provider.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {item.comment}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleRecommendExisting(
                          item.provider.id,
                          item.provider.name
                        )
                      }
                      className="shrink-0 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      推薦這位
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleRecommendNew}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <h2 className="text-xs font-bold text-slate-800">
              30 秒代建新師傅名片並推薦（自動套用 {getCategoryLabel(category)} ·{" "}
              {serviceArea}）
            </h2>

            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="師傅稱呼 / 招牌名稱（例：陳師傅水電）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="聯絡電話"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
              <input
                type="text"
                value={lineContact}
                onChange={(e) => setLineContact(e.target.value)}
                placeholder="LINE ID（與電話擇一）"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTier(EndorsementTier.PERSONALLY_HIRED)}
                className={cn(
                  "rounded-xl border py-2 text-xs font-semibold",
                  tier === EndorsementTier.PERSONALLY_HIRED
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-200 text-slate-600"
                )}
              >
                ★ 親自雇用過
              </button>
              <button
                type="button"
                onClick={() => setTier(EndorsementTier.ACQUAINTANCE_ONLY)}
                className={cn(
                  "rounded-xl border py-2 text-xs font-semibold",
                  tier === EndorsementTier.ACQUAINTANCE_ONLY
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-200 text-slate-600"
                )}
              >
                認識但未雇用
              </button>
            </div>

            <textarea
              required
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="一句話推薦理由（例：手路很細、報價公道）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {isPending ? "送出中..." : `送出推薦給 ${seekerName}`}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs leading-relaxed text-slate-600">
            手邊沒有合適師傅沒關係！幫 {seekerName}{" "}
            轉傳給可能認識師傅的朋友，若透過你的轉傳成功媒合，你也會成為引薦鏈成員並獲得感謝咖啡金點數。
          </p>

          {!forwardPath ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleGenerateForward}
              className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {isPending ? "產生中..." : "產生我的專屬轉傳連結"}
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                <code>{forwardPath}</code>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleLineForward}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#06C755] py-2.5 text-xs font-semibold text-white hover:bg-[#05b34c]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  轉傳到 LINE
                </button>
                <button
                  type="button"
                  onClick={handleCopyForward}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-teal-700" />
                      已複製
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      複製
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
