"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus, Check, Users, Share2 } from "lucide-react";
import type { FriendSummaryDTO } from "@/server/dto/search.dto";
import { buildShareUrl, shareFriendInviteViaLine } from "@/lib/liff-share";

export function FriendInviteCard({
  userId,
  displayName,
  friends,
}: {
  userId: string;
  displayName?: string;
  friends: FriendSummaryDTO[];
}) {
  const [copied, setCopied] = useState(false);
  const invitePath = `/invite/${userId}`;

  async function handleCopyInvite() {
    const fullUrl = buildShareUrl(invitePath);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback if clipboard unavailable
    }
  }

  function handleLineInvite() {
    void shareFriendInviteViaLine({ userId, displayName });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Users className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-bold text-slate-900">
            我的一度好友（{friends.length}）
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleLineInvite}
            className="inline-flex items-center gap-1 rounded-lg bg-[#06C755] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#05b34c]"
          >
            <Share2 className="h-3.5 w-3.5" />
            LINE 邀請
          </button>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                已複製
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                複製連結
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
        <code className="truncate text-slate-600">{invitePath}</code>
        <Link
          href={invitePath}
          className="shrink-0 font-semibold text-teal-700 hover:underline"
        >
          預覽 →
        </Link>
      </div>

      {friends.length === 0 ? (
        <p className="text-xs text-slate-500">
          目前還沒有連結的好友，複製上方連結傳到 LINE 邀請朋友互通口袋名單！
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {friends.map((friend) => (
            <li
              key={friend.id}
              className="flex items-center justify-between py-2 text-xs"
            >
              <div>
                <span className="font-semibold text-slate-800">
                  {friend.displayName}
                </span>
                {friend.region && (
                  <span className="ml-2 text-slate-400">{friend.region}</span>
                )}
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                口袋 {friend.pocketCount} 位
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
