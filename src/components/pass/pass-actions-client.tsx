"use client";

import { useState } from "react";
import { Copy, Check, Share2, Phone, MessageCircle } from "lucide-react";

export function PassActionsClient({
  phone,
  lineContact,
  connectorNames,
  copyableMessage,
  isSeekerViewer,
}: {
  phone: string | null;
  lineContact: string | null;
  connectorNames: string[];
  copyableMessage: string;
  isSeekerViewer: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(copyableMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable
    }
  }

  function handleSendLine() {
    window.open(
      `https://line.me/R/msg/text/?${encodeURIComponent(copyableMessage)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  if (!isSeekerViewer) {
    return null;
  }

  const hasDirectContact = Boolean(phone || lineContact);
  const firstConnector = connectorNames[0] ?? "推薦人";

  return (
    <div className="space-y-4">
      {/* Unlocked Contact Box or Referrer-Mediated Intro Box */}
      {hasDirectContact ? (
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-bold text-emerald-900">
            已解鎖師傅聯絡方式（僅你本人可見）
          </div>
          <div className="space-y-1.5 text-sm text-slate-800">
            {phone && (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Phone className="h-4 w-4 text-teal-700" />
                  {phone}
                </span>
                <a
                  href={`tel:${phone}`}
                  className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 shadow-2xs"
                >
                  撥打電話
                </a>
              </div>
            )}
            {lineContact && (
              <div className="flex items-center gap-1.5 font-medium">
                <MessageCircle className="h-4 w-4 text-[#06C755]" />
                LINE ID：{lineContact}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-xs font-bold text-amber-900">
            🤝 由推薦人【{firstConnector}】協助牽線
          </div>
          <p className="text-xs leading-relaxed text-amber-800">
            此專家暫未填寫公開電話或 LINE ID。系統已通知推薦人協助介紹，你也可以直接點下方按鈕用 LINE 聯繫【{firstConnector}】幫你拉群或轉傳聯絡資訊！
          </p>
        </div>
      )}

      {/* Copyable Referral Message */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="text-xs font-semibold text-slate-700">
          {hasDirectContact
            ? "建議聯絡話術（讓師傅知道是熟人介紹）"
            : `傳給【${firstConnector}】的牽線訊息`}
        </div>
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
          {copyableMessage}
        </pre>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleSendLine}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#06C755] py-2.5 text-xs font-semibold text-white hover:bg-[#05b34c]"
          >
            <Share2 className="h-3.5 w-3.5" />
            {hasDirectContact ? "用 LINE 傳給師傅" : `用 LINE 傳給 ${firstConnector}`}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-teal-700" />
                已複製
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                複製話術
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
