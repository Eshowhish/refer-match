"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

interface DemoPersona {
  id: string;
  displayName: string;
  region: string | null;
  roleHint: string;
}

export function DevLoginPanel({
  personas,
  callbackUrl,
}: {
  personas: DemoPersona[];
  callbackUrl: string;
}) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDevLogin(userId: string) {
    setLoadingId(userId);
    setError(null);
    const result = await signIn("dev-mock", {
      userId,
      redirect: false,
      callbackUrl,
    });

    if (result?.error) {
      setError("登入失敗，請確認已執行資料庫 seed。");
      setLoadingId(null);
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-amber-800 uppercase">
          Dev Mock 測試身分切換
        </span>
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          僅限非正式環境
        </span>
      </div>
      <div className="space-y-2">
        {personas.map((persona) => (
          <button
            key={persona.id}
            type="button"
            disabled={loadingId !== null}
            onClick={() => handleDevLogin(persona.id)}
            className="flex w-full items-center justify-between rounded-xl border border-amber-200/80 bg-white px-3.5 py-2.5 text-left transition hover:border-teal-500 hover:bg-teal-50/30 disabled:opacity-60"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {persona.displayName}
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {persona.region ?? "未設定地區"}
                </span>
              </div>
              <div className="text-xs text-slate-500">{persona.roleHint}</div>
            </div>
            <span className="text-xs font-semibold text-teal-700">
              {loadingId === persona.id ? "登入中..." : "以此身分登入 →"}
            </span>
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
