"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { claimProviderAction } from "@/app/claim/[token]/actions";

export function ClaimButton({ token }: { token: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [claimedName, setClaimedName] = useState<string | null>(null);

  function handleClaim() {
    setError(null);
    startTransition(async () => {
      const res = await claimProviderAction(token);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setClaimedName(res.providerName);
      router.refresh();
    });
  }

  if (claimedName) {
    return (
      <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-center">
        <p className="text-sm font-bold text-emerald-800">
          認領成功！「{claimedName}」已綁定至你的帳號
        </p>
        <button
          type="button"
          onClick={() => router.push("/profile")}
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
        >
          前往個人頁查看名片 →
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        disabled={isPending}
        onClick={handleClaim}
        className="w-full rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60"
      >
        {isPending ? "認領處理中..." : "我是本人，一鍵認領此名片"}
      </button>
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
