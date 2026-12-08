"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { EndorsementTier } from "@prisma/client";
import { Plus, Link2, Check, Pencil, Trash2, Phone, MessageCircle } from "lucide-react";
import type { PocketListItemDTO } from "@/server/dto/provider.dto";
import { getCategoryLabel } from "@/lib/taxonomy";
import {
  generateClaimLinkAction,
  removeFromPocketListAction,
  updateEndorsementAction,
} from "@/app/(main)/pocket/actions";
import { ProxyProviderForm } from "./proxy-provider-form";

export function PocketListClient({
  initialItems,
}: {
  initialItems: PocketListItemDTO[];
}) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTier, setEditTier] = useState<EndorsementTier>(
    EndorsementTier.PERSONALLY_HIRED
  );
  const [editComment, setEditComment] = useState("");
  const [claimLinks, setClaimLinks] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function startEdit(item: PocketListItemDTO) {
    setEditingId(item.endorsementId);
    setEditTier(item.tier);
    setEditComment(item.comment);
    setFeedbackMsg(null);
  }

  function handleSaveEdit(endorsementId: string) {
    startTransition(async () => {
      const res = await updateEndorsementAction({
        endorsementId,
        tier: editTier,
        comment: editComment,
      });
      if (!res.ok) {
        setFeedbackMsg(res.error);
        return;
      }
      setEditingId(null);
      setFeedbackMsg("已更新推薦內容");
    });
  }

  function handleRemove(endorsementId: string, providerName: string) {
    if (!confirm(`確定要將「${providerName}」移出你的口袋名單嗎？`)) {
      return;
    }
    startTransition(async () => {
      const res = await removeFromPocketListAction(endorsementId);
      if (!res.ok) {
        setFeedbackMsg(res.error);
        return;
      }
      setFeedbackMsg("已從口袋名單移除");
    });
  }

  function handleGenerateClaimLink(providerId: string) {
    setFeedbackMsg(null);
    startTransition(async () => {
      const res = await generateClaimLinkAction(providerId);
      if (!res.ok) {
        setFeedbackMsg(res.error);
        return;
      }
      const fullUrl = `${window.location.origin}${res.data.claimPath}`;
      setClaimLinks((prev) => ({ ...prev, [providerId]: res.data.claimPath }));
      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedId(providerId);
        setTimeout(() => setCopiedId(null), 2500);
      } catch {
        // Clipboard API may be unavailable in non-HTTPS contexts
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">我的口袋名單</h1>
          <p className="text-xs text-slate-500">
            收錄你信任的好師傅，讓一度與二度熟人搜尋得到
          </p>
        </div>
        {!showCreateForm && (
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            新增師傅
          </button>
        )}
      </div>

      {feedbackMsg && (
        <div className="rounded-xl bg-teal-50 px-3.5 py-2 text-xs font-medium text-teal-800">
          {feedbackMsg}
        </div>
      )}

      {showCreateForm && (
        <ProxyProviderForm
          onSuccess={(mergedExisting) => {
            setShowCreateForm(false);
            setFeedbackMsg(
              mergedExisting
                ? "系統偵測到此師傅已有熟人建立，已自動合併並疊加你的口碑背書！"
                : "已成功新增師傅至口袋名單！"
            );
          }}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {initialItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            口袋名單目前是空的
          </p>
          <p className="mt-1 text-xs text-slate-500">
            30 秒記錄你合作過的好師傅，幫朋友省去踩雷風險！
          </p>
          {!showCreateForm && (
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="mt-4 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
            >
              立即新增第一位師傅
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {initialItems.map((item) => {
            const isEditing = editingId === item.endorsementId;
            const claimPath = claimLinks[item.provider.id];

            return (
              <article
                key={item.endorsementId}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {item.provider.name}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={
                          item.tier === EndorsementTier.PERSONALLY_HIRED
                            ? "rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800"
                            : "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        }
                      >
                        {item.tier === EndorsementTier.PERSONALLY_HIRED
                          ? "★ 親自雇用過"
                          : "認識但未雇用"}
                      </span>
                      <span
                        className={
                          item.provider.claimStatus === "CLAIMED"
                            ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                            : "rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
                        }
                      >
                        {item.provider.claimStatus === "CLAIMED"
                          ? "師傅已認領"
                          : "待認領名片"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label="編輯推薦"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleRemove(item.endorsementId, item.provider.name)
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="移除"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Categories & Areas */}
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {item.provider.categories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {getCategoryLabel(cat)}
                    </span>
                  ))}
                  {item.provider.serviceAreas.map((area) => (
                    <span
                      key={area}
                      className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {area}
                    </span>
                  ))}
                </div>

                {/* Contact info (visible to pocket list owner) */}
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600">
                  {item.provider.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {item.provider.phone}
                    </span>
                  )}
                  {item.provider.lineContact && (
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5 text-slate-400" />
                      LINE: {item.provider.lineContact}
                    </span>
                  )}
                </div>

                {/* Comment or inline editor */}
                {isEditing ? (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditTier(EndorsementTier.PERSONALLY_HIRED)
                        }
                        className={`flex-1 rounded-lg border py-1.5 text-xs font-medium ${
                          editTier === EndorsementTier.PERSONALLY_HIRED
                            ? "border-teal-700 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        親自雇用過
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditTier(EndorsementTier.ACQUAINTANCE_ONLY)
                        }
                        className={`flex-1 rounded-lg border py-1.5 text-xs font-medium ${
                          editTier === EndorsementTier.ACQUAINTANCE_ONLY
                            ? "border-teal-700 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        認識但未雇用
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={editComment}
                      onChange={(e) => setEditComment(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs outline-none focus:border-teal-600"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg px-3 py-1.5 text-xs text-slate-600"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSaveEdit(item.endorsementId)}
                        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        儲存變更
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                    「{item.comment}」
                  </p>
                )}

                {/* 1-Click Claim Link Generator for UNCLAIMED providers */}
                {item.provider.claimStatus === "UNCLAIMED" && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">
                        邀請師傅認領名片、管理接案狀態
                      </span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleGenerateClaimLink(item.provider.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/60 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100/70"
                      >
                        {copiedId === item.provider.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            已複製連結
                          </>
                        ) : (
                          <>
                            <Link2 className="h-3.5 w-3.5" />
                            產生認領連結
                          </>
                        )}
                      </button>
                    </div>

                    {claimPath && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]">
                        <code className="truncate text-slate-600">
                          {claimPath}
                        </code>
                        <Link
                          href={claimPath}
                          className="shrink-0 font-semibold text-teal-700 hover:underline"
                        >
                          預覽認領頁 →
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
