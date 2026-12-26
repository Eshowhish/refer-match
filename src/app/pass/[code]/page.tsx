import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { auth } from "@/server/auth";
import { unlockPassService } from "@/server/services/unlock-pass.service";
import { getCategoryLabel } from "@/lib/taxonomy";
import { PassActionsClient } from "@/components/pass/pass-actions-client";
import { FeedbackFormClient } from "@/components/pass/feedback-form-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const pass = await unlockPassService.getPassByCode(code);
  if (!pass) {
    return { title: "找不到引薦憑證｜ReferMatch" };
  }
  return {
    title: `熟人引薦憑證 ${pass.passCode}｜${pass.provider.name}`,
    description: `${pass.trustBannerText} — ReferMatch 熟人推薦技能媒合`,
  };
}

export default async function ReferralPassPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const session = await auth();
  const pass = await unlockPassService.getPassByCode(code, session?.user?.id);

  if (!pass) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-base font-bold text-slate-900">
            找不到此熟人引薦憑證
          </h1>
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

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 py-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        返回熟人搜尋
      </Link>

      {/* Referral Pass Card */}
      <section className="overflow-hidden rounded-2xl border border-teal-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-teal-700 to-teal-900 px-5 py-4 text-white">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-100">
              <ShieldCheck className="h-4 w-4" />
              ReferMatch 熟人引薦憑證
            </span>
            <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-bold">
              {pass.passCode}
            </span>
          </div>
          <h1 className="mt-2 text-xl font-bold">{pass.provider.name}</h1>
          <p className="mt-1 text-xs text-teal-100">{pass.trustBannerText}</p>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-1.5">
            {pass.provider.categories.map((cat) => (
              <span
                key={cat}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
              >
                {getCategoryLabel(cat)}
              </span>
            ))}
            {pass.provider.serviceAreas.map((area) => (
              <span
                key={area}
                className="rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-600"
              >
                {area}
              </span>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="text-slate-500">持證需求方</span>
            <span className="font-semibold text-slate-900">
              {pass.seeker.displayName}
            </span>
          </div>

          <PassActionsClient
            phone={pass.provider.phone}
            lineContact={pass.provider.lineContact}
            connectorNames={pass.connectorNames}
            copyableMessage={pass.copyableMessage}
            isSeekerViewer={pass.isSeekerViewer}
          />

          <p className="text-[11px] leading-relaxed text-slate-400">
            免責聲明：推薦人僅出於善意分享個人消費經驗，不對服務執行品質或報價負連帶擔保責任；服務費用由需求方與師傅線下直接結算。
          </p>
        </div>
      </section>

      {pass.isSeekerViewer && (
        <FeedbackFormClient
          passCode={pass.passCode}
          providerName={pass.provider.name}
          hasFeedback={pass.hasFeedback}
        />
      )}
    </main>
  );
}
