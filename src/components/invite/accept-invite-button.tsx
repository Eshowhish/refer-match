"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acceptInviteAction } from "@/app/invite/[inviterId]/actions";

export function AcceptInviteButton({
  inviterId,
  inviterName,
}: {
  inviterId: string;
  inviterName: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  function handleAccept() {
    setError(null);
    startTransition(async () => {
      const res = await acceptInviteAction(inviterId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setConnected(true);
      router.refresh();
    });
  }

  if (connected) {
    return (
      <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-center">
        <p className="text-sm font-bold text-emerald-800">
          已和「{inviterName}」成為一度熟人好友！
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
        >
          立即搜尋熟人口袋名單 →
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={isPending}
        onClick={handleAccept}
        className="w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60"
      >
        {isPending ? "連線中..." : `接受 ${inviterName} 的邀請，互通口袋名單`}
      </button>
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
