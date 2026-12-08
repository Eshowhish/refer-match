"use client";

import { useState, useTransition } from "react";
import { ThumbsUp, ShieldAlert, CheckCircle2 } from "lucide-react";
import { PRIVATE_FLAG_REASONS } from "@/lib/validators/feedback";
import { submitFeedbackAction } from "@/app/pass/[code]/actions";
import { cn } from "@/lib/utils";

export function FeedbackFormClient({
  passCode,
  providerName,
  hasFeedback,
}: {
  passCode: string;
  providerName: string;
  hasFeedback: boolean;
}) {
  const [mode, setMode] = useState<"positive" | "flag" | null>(null);
  const [publicComment, setPublicComment] = useState("");
  const [privateFlagReason, setPrivateFlagReason] = useState<string>(
    PRIVATE_FLAG_REASONS[0]
  );
  const [customReason, setCustomReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (hasFeedback || doneMsg) {
    return (
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
        <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-700" />
        <p className="mt-1.5 text-xs font-bold text-emerald-900">
          {doneMsg ?? "已完成完工回饋，感謝你共同維護熟人信任圈！"}
        </p>
      </section>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!mode) return;
    setError(null);

    const isPositive = mode === "positive";
    const finalReason =
      privateFlagReason === PRIVATE_FLAG_REASONS[PRIVATE_FLAG_REASONS.length - 1] &&
      customReason.trim()
        ? customReason.trim()
        : privateFlagReason;

    startTransition(async () => {
      const res = await submitFeedbackAction({
        passCode,
        isPositive,
        publicComment: isPositive ? publicComment : undefined,
        privateFlagReason: isPositive ? undefined : finalReason,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      if (res.isPositive) {
        setDoneMsg(
          `好評已公開疊加至「${providerName}」並自動收錄到你的口袋名單！同時已發放 ${res.totalPointsAwarded} 點感謝咖啡金給引薦好友。`
        );
      } else {
        setDoneMsg(
          "已收到你的私密踩雷回報。系統僅用於靜默降權評估，絕不會公開顯示，也不會通知推薦好友，請放心！"
        );
      }
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div>
        <h2 className="text-sm font-bold text-slate-900">
          服務完成了嗎？留下完工回饋
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          好評將公開疊加口碑並贈送引薦人咖啡點；踩雷回報採完全私密保護，不傷朋友感情。
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode("positive");
            setError(null);
          }}
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition",
            mode === "positive"
              ? "border-teal-700 bg-teal-50 text-teal-900"
              : "border-slate-200 bg-white text-slate-700 hover:border-teal-300"
          )}
        >
          <ThumbsUp className="h-4 w-4 text-teal-700" />
          <span className="text-xs font-bold">滿意・公開疊加好評</span>
          <span className="text-[10px] text-slate-500">
            發放感謝咖啡點給引薦人
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode("flag");
            setError(null);
          }}
          className={cn(
            "flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition",
            mode === "flag"
              ? "border-amber-600 bg-amber-50 text-amber-900"
              : "border-slate-200 bg-white text-slate-700 hover:border-amber-300"
          )}
        >
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          <span className="text-xs font-bold">不滿意・私密踩雷回報</span>
          <span className="text-[10px] text-slate-500">
            不公開、不通知推薦好友
          </span>
        </button>
      </div>

      {mode && (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          {mode === "positive" ? (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">
                公開推薦評語（將同步加入你的口袋名單）
              </label>
              <textarea
                required
                rows={2}
                value={publicComment}
                onChange={(e) => setPublicComment(e.target.value)}
                placeholder="例：師傅很準時、問題一次修好，報價透明實在！"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                私密回報原因（僅供系統風控降權，絕不對外顯示）
              </label>
              <select
                value={privateFlagReason}
                onChange={(e) => setPrivateFlagReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-600"
              >
                {PRIVATE_FLAG_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {privateFlagReason ===
                PRIVATE_FLAG_REASONS[PRIVATE_FLAG_REASONS.length - 1] && (
                <textarea
                  rows={2}
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="簡述遇到的狀況（僅供系統風控參考）"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-amber-600"
                />
              )}
            </div>
          )}

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className={cn(
              "w-full rounded-xl py-2.5 text-sm font-semibold text-white transition disabled:opacity-60",
              mode === "positive"
                ? "bg-teal-700 hover:bg-teal-800"
                : "bg-amber-600 hover:bg-amber-700"
            )}
          >
            {isPending
              ? "送出中..."
              : mode === "positive"
                ? "確認完工並送出公開好評"
                : "送出私密踩雷回報"}
          </button>
        </form>
      )}
    </section>
  );
}
