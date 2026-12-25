"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { EndorsementTier } from "@prisma/client";
import { ArrowLeft, Hand, UserCheck, Share2, CheckCircle2 } from "lucide-react";
import type {
  NetworkJobDTO,
  RequestCardDTO,
} from "@/server/dto/request-card.dto";
import type {
  ClaimedProviderProfileDTO,
  PocketListItemDTO,
} from "@/server/dto/provider.dto";
import { getCategoryLabel } from "@/lib/taxonomy";
import { selfPitchAction } from "@/app/(main)/jobs/actions";
import {
  recommendExistingAction,
  recommendNewAction,
} from "@/app/r/[token]/actions";
import { closeRequestCardAction } from "@/app/(main)/requests/actions";
import { shareRequestCardViaLine } from "@/lib/liff-share";
import { Avatar } from "@/components/ui/avatar";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Toast, type ToastState } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export function JobsClient({
  networkJobs,
  myRequests,
  myPocketList,
  myExpertProfile,
}: {
  networkJobs: NetworkJobDTO[];
  myRequests: RequestCardDTO[];
  myPocketList: PocketListItemDTO[];
  myExpertProfile: ClaimedProviderProfileDTO | null;
}) {
  const [tab, setTab] = useState<"network" | "mine">("network");
  const [pitchTarget, setPitchTarget] = useState<NetworkJobDTO | null>(null);
  const [referTarget, setReferTarget] = useState<NetworkJobDTO | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isPending, startTransition] = useTransition();

  // Self-pitch form
  const [pitchText, setPitchText] = useState("");
  const [pitchPhone, setPitchPhone] = useState(myExpertProfile?.phone ?? "");
  const [pitchLine, setPitchLine] = useState(
    myExpertProfile?.lineContact ?? ""
  );

  // Quick recommend new expert form
  const [recName, setRecName] = useState("");
  const [recPhone, setRecPhone] = useState("");
  const [recLine, setRecLine] = useState("");
  const [recComment, setRecComment] = useState("");

  function handleSubmitPitch(e: React.FormEvent) {
    e.preventDefault();
    if (!pitchTarget) return;
    startTransition(async () => {
      const res = await selfPitchAction({
        shareToken: pitchTarget.shareToken,
        pitch: pitchText,
        phone: pitchPhone,
        lineContact: pitchLine,
      });
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        return;
      }
      setPitchTarget(null);
      setPitchText("");
      setToast({ message: "已毛遂自薦並通知案主！" });
    });
  }

  function handleReferExisting(providerId: string, providerName: string) {
    if (!referTarget) return;
    startTransition(async () => {
      const res = await recommendExistingAction({
        shareToken: referTarget.shareToken,
        providerId,
      });
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        return;
      }
      setReferTarget(null);
      setToast({ message: `已將「${providerName}」推薦給 ${referTarget.seekerName}！` });
    });
  }

  function handleReferNew(e: React.FormEvent) {
    e.preventDefault();
    if (!referTarget) return;
    startTransition(async () => {
      const res = await recommendNewAction({
        shareToken: referTarget.shareToken,
        name: recName,
        phone: recPhone,
        lineContact: recLine,
        tier: EndorsementTier.PERSONALLY_HIRED,
        comment: recComment,
      });
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        return;
      }
      setReferTarget(null);
      setRecName("");
      setRecPhone("");
      setRecLine("");
      setRecComment("");
      setToast({ message: "已推薦熟人並通知案主！" });
    });
  }

  function handleCloseMyRequest(requestId: string) {
    startTransition(async () => {
      const res = await closeRequestCardAction(requestId);
      if (!res.ok) {
        setToast({ message: res.error, variant: "error" });
        return;
      }
      setToast({ message: "已結案" });
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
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
          <h1 className="text-lg font-bold text-slate-900">找案子</h1>
        </div>
      </div>

      {/* 2-Tab Pill Switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab("network")}
          className={cn(
            "rounded-xl py-2 text-xs font-semibold transition",
            tab === "network"
              ? "bg-white text-slate-900 shadow-2xs"
              : "text-slate-500"
          )}
        >
          熟人案子（{networkJobs.length}）
        </button>
        <button
          type="button"
          onClick={() => setTab("mine")}
          className={cn(
            "rounded-xl py-2 text-xs font-semibold transition",
            tab === "mine"
              ? "bg-white text-slate-900 shadow-2xs"
              : "text-slate-500"
          )}
        >
          我發的案子（{myRequests.length}）
        </button>
      </div>

      {tab === "network" ? (
        networkJobs.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-800">
              熟人圈目前沒有待接的案子
            </p>
            <p className="text-xs text-slate-500">
              邀請更多 LINE 好友加入，有需求時會第一時間出現在這裡
            </p>
            <Link
              href="/profile"
              className="mt-2 rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
            >
              邀請 LINE 好友
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {networkJobs.map((job) => (
              <article
                key={job.id}
                className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={job.seekerName} size="sm" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {job.seekerName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {job.degree === 1
                          ? "一度好友"
                          : `透過 ${job.viaFriendName} 認識`}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                      {getCategoryLabel(job.category)}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                      {job.serviceArea}
                    </span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-800">
                  {job.description}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPitchTarget(job)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                  >
                    <Hand className="h-3.5 w-3.5" />
                    毛遂自薦
                  </button>
                  <button
                    type="button"
                    onClick={() => setReferTarget(job)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    推薦熟人
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : myRequests.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            你還沒發過任何需求案子
          </p>
          <Link
            href="/experts"
            className="mt-2 rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
          >
            前往「找專家」發需求
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {myRequests.map((req) => (
            <article
              key={req.id}
              className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                    {getCategoryLabel(req.category)}
                  </span>
                  <span className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-500">
                    {req.serviceArea}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-teal-700">
                  {req.status === "CLOSED"
                    ? "已結案"
                    : req.status === "MATCHED"
                      ? "有人回應"
                      : "徵求中"}
                </span>
              </div>

              <p className="text-sm text-slate-800">{req.description}</p>

              {req.recommendations.length > 0 && (
                <div className="space-y-1.5 rounded-xl bg-emerald-50/70 p-3">
                  {req.recommendations.map((rec, idx) => (
                    <div
                      key={`${rec.providerId}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">
                          {rec.providerName}
                        </span>
                        <span className="ml-1.5 text-[11px] text-slate-500">
                          {rec.recommenderName}
                        </span>
                      </div>
                      <Link
                        href={`/experts?q=${encodeURIComponent(rec.providerName)}`}
                        className="shrink-0 font-semibold text-teal-700"
                      >
                        聯絡 →
                      </Link>
                    </div>
                  ))}
                </div>
              )}

              {req.status !== "CLOSED" && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      void shareRequestCardViaLine({
                        shareToken: req.shareToken,
                        categoryLabel: getCategoryLabel(req.category),
                        serviceArea: req.serviceArea,
                        description: req.description,
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#06C755] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    LINE 分享
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleCloseMyRequest(req.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    結案
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Self-Pitch Bottom Sheet */}
      <BottomSheet
        open={Boolean(pitchTarget)}
        title={`向 ${pitchTarget?.seekerName ?? ""} 毛遂自薦`}
        onClose={() => setPitchTarget(null)}
      >
        <form onSubmit={handleSubmitPitch} className="space-y-3">
          <textarea
            required
            rows={3}
            value={pitchText}
            onChange={(e) => setPitchText(e.target.value)}
            placeholder="簡述你的相關經驗或可配合時間（例：我剛好做這行，這週六可以幫你看看）"
            className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
          />

          {!myExpertProfile?.phone && !myExpertProfile?.lineContact && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={pitchPhone}
                onChange={(e) => setPitchPhone(e.target.value)}
                placeholder="聯絡電話"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
              />
              <input
                type="text"
                value={pitchLine}
                onChange={(e) => setPitchLine(e.target.value)}
                placeholder="LINE ID（擇一）"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {isPending ? "送出中..." : "送出毛遂自薦"}
          </button>
        </form>
      </BottomSheet>

      {/* Recommend Trusted Friend Bottom Sheet */}
      <BottomSheet
        open={Boolean(referTarget)}
        title={`推薦熟人給 ${referTarget?.seekerName ?? ""}`}
        onClose={() => setReferTarget(null)}
      >
        <div className="space-y-4">
          {myPocketList.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                從我的熟人名單一鍵推薦
              </div>
              {myPocketList.map((item) => (
                <div
                  key={item.endorsementId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"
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
                      handleReferExisting(item.provider.id, item.provider.name)
                    }
                    className="shrink-0 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    推薦
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleReferNew}
            className="space-y-2.5 border-t border-slate-100 pt-3"
          >
            <div className="text-xs font-semibold text-slate-600">
              或直接輸入認識的專家
            </div>
            <input
              type="text"
              required
              value={recName}
              onChange={(e) => setRecName(e.target.value)}
              placeholder="專家稱呼（例：陳師傅水電）"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={recPhone}
                onChange={(e) => setRecPhone(e.target.value)}
                placeholder="聯絡電話"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
              />
              <input
                type="text"
                value={recLine}
                onChange={(e) => setRecLine(e.target.value)}
                placeholder="LINE ID（擇一）"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-600"
              />
            </div>
            <input
              type="text"
              required
              value={recComment}
              onChange={(e) => setRecComment(e.target.value)}
              placeholder="一句話推薦原因"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-2xl bg-slate-900 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "送出中..." : "推薦這位專家"}
            </button>
          </form>
        </div>
      </BottomSheet>
    </div>
  );
}
