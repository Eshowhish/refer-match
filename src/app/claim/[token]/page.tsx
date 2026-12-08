import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/server/auth";
import { providerService } from "@/server/services/provider.service";
import { getCategoryLabel } from "@/lib/taxonomy";
import { ClaimButton } from "@/components/claim/claim-button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const preview = await providerService.getClaimPreview(token);

  if (!preview.provider) {
    return { title: "認領連結無效｜ReferMatch" };
  }

  return {
    title: `邀請認領師傅名片：${preview.provider.name}｜ReferMatch`,
    description: `熟人已在 ReferMatch 推薦了「${preview.provider.name}」，點擊認領並管理你的口碑名片。`,
  };
}

export default async function ClaimProviderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [preview, session] = await Promise.all([
    providerService.getClaimPreview(token),
    auth(),
  ]);

  if (preview.tokenStatus === "NOT_FOUND" || !preview.provider) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-base font-bold text-slate-900">
            找不到此認領連結
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            連結可能輸入有誤，請向推薦你的朋友重新索取認領網址。
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
          >
            回到首頁
          </Link>
        </div>
      </main>
    );
  }

  const { provider, tokenStatus } = preview;

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-8">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="space-y-1 text-center">
          <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-800">
            ReferMatch 熟人推薦名片認領
          </span>
          <h1 className="pt-1 text-xl font-bold text-slate-900">
            {provider.name}
          </h1>
          <p className="text-xs text-slate-500">
            已有 {provider.endorsementCount} 位熟人收錄於口袋名單
            {provider.referrerNames.length > 0 &&
              `（包含 ${provider.referrerNames.join("、")}）`}
          </p>
        </div>

        <div className="space-y-2 rounded-xl bg-slate-50 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            服務分類與地區
          </div>
          <div className="flex flex-wrap gap-1.5">
            {provider.categories.map((cat) => (
              <span
                key={cat}
                className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-800 shadow-2xs"
              >
                {getCategoryLabel(cat)}
              </span>
            ))}
            {provider.serviceAreas.map((area) => (
              <span
                key={area}
                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600"
              >
                {area}
              </span>
            ))}
          </div>
        </div>

        {tokenStatus === "VALID" ? (
          session?.user?.id ? (
            <ClaimButton token={token} />
          ) : (
            <div className="space-y-2.5">
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(`/claim/${token}`)}`}
                className="block w-full rounded-xl bg-teal-700 py-3 text-center text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                登入後一鍵認領此名片
              </Link>
              <p className="text-center text-[11px] text-slate-500">
                認領後可自行更新聯絡方式、服務地區與接案狀態
              </p>
            </div>
          )
        ) : (
          <div className="rounded-xl bg-amber-50 p-4 text-center">
            <p className="text-sm font-semibold text-amber-800">
              {tokenStatus === "ALREADY_CLAIMED" || tokenStatus === "USED"
                ? "此師傅名片已被認領"
                : "此認領連結已過期"}
            </p>
            <p className="mt-1 text-xs text-amber-700">
              {tokenStatus === "EXPIRED"
                ? "請聯絡推薦你的朋友重新產生新的認領連結。"
                : "若有任何疑問，請返回個人頁查看狀態。"}
            </p>
            <Link
              href="/"
              className="mt-3 inline-block rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs"
            >
              前往 ReferMatch 首頁
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
