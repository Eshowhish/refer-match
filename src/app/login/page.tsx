import { redirect } from "next/navigation";
import Image from "next/image";
import { auth, signIn } from "@/server/auth";
import { prisma } from "@/server/db";
import { isDevAuthEnabled } from "@/lib/env";
import { DevLoginPanel } from "@/components/dev-login-panel";

export const dynamic = "force-dynamic";

const ROLE_HINTS: Record<string, string> = {
  user_ming: "需求方（好友：阿華 → 二度：小美）",
  user_hua: "一度熟人（口袋有陳師傅水電）",
  user_mei: "二度熟人（口袋有林師傅冷氣）",
  user_wei: "三度以外（對小明不可見）",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl || "/";
  const authError = params.error;

  if (session?.user?.id) {
    redirect(callbackUrl);
  }

  const lineEnabled = Boolean(
    process.env.AUTH_LINE_ID && process.env.AUTH_LINE_SECRET
  );
  const devEnabled = isDevAuthEnabled();

  const demoUsers = devEnabled
    ? await prisma.user.findMany({
        where: { id: { in: Object.keys(ROLE_HINTS) } },
        select: { id: true, displayName: true, region: true },
        orderBy: { id: "asc" },
      })
    : [];

  return (
    <main className="flex flex-1 flex-col justify-between px-5 py-10">
      <div className="space-y-6">
        <div className="space-y-2 text-center">
          <Image
            src="/icons/refermatch-icon-512.png"
            alt="ReferMatch"
            width={56}
            height={56}
            priority
            className="mx-auto rounded-2xl shadow-sm"
          />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ReferMatch
          </h1>
          <p className="text-sm text-slate-600">
            熟人推薦技能媒合・從朋友的口袋名單找好師傅
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">
            快速登入
          </h2>
          {authError && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              登入失敗（{authError}），請稍後再試或檢查 LINE Login 授權設定。
            </div>
          )}
          {lineEnabled ? (
            <form
              action={async () => {
                "use server";
                await signIn("line", { redirectTo: callbackUrl });
              }}
            >
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#06C755] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#05b34c]"
              >
                使用 LINE 帳號登入
              </button>
            </form>
          ) : (
            <div className="rounded-xl bg-slate-100 p-3 text-xs text-slate-600">
              尚未設定 LINE Login 金鑰（<code>AUTH_LINE_ID</code> /{" "}
              <code>AUTH_LINE_SECRET</code>）。本機開發請使用下方 Dev Mock
              測試帳號。
            </div>
          )}
        </div>

        {devEnabled && demoUsers.length > 0 && (
          <DevLoginPanel
            callbackUrl={callbackUrl}
            personas={demoUsers.map((u) => ({
              ...u,
              roleHint: ROLE_HINTS[u.id] ?? "測試帳號",
            }))}
          />
        )}
      </div>

      <p className="mt-8 text-center text-[11px] leading-relaxed text-slate-400">
        推薦人僅出於善意分享個人消費經驗，不對服務施工品質或報價負連帶擔保責任。
      </p>
    </main>
  );
}
