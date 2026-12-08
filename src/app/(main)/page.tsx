import Link from "next/link";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { SERVICE_CATEGORIES } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();

  if (!session?.user?.id) {
    return (
      <div className="space-y-6 py-4">
        <section className="rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 p-6 text-white shadow-sm">
          <h1 className="text-xl font-bold leading-snug">
            修水電、洗冷氣，
            <br />
            先問熟人口袋裡的好師傅
          </h1>
          <p className="mt-2 text-sm text-teal-100">
            只看一度與二度好友親自背書的名單，免踩假評價雷區。
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 shadow-xs transition hover:bg-teal-50"
          >
            立即登入查看熟人名單 →
          </Link>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-800">熱門居家服務</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {SERVICE_CATEGORIES.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="text-sm font-semibold text-slate-900">
                  {cat.label}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {cat.description}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const [friendCount, endorsementCount, user] = await Promise.all([
    prisma.friendship.count({ where: { userId: session.user.id } }),
    prisma.endorsement.count({ where: { referrerUserId: session.user.id } }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { displayName: true, region: true, pointsBalance: true },
    }),
  ]);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="text-xs text-slate-500">
          嗨，{user?.displayName ?? "朋友"}（{user?.region ?? "尚未設定地區"}）
        </div>
        <h1 className="mt-1 text-lg font-bold text-slate-900">
          今天想找哪一類好師傅？
        </h1>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-lg font-bold text-teal-700">{friendCount}</div>
            <div className="text-[11px] text-slate-500">一度好友</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-lg font-bold text-teal-700">
              {endorsementCount}
            </div>
            <div className="text-[11px] text-slate-500">我的口袋名單</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-lg font-bold text-amber-600">
              {user?.pointsBalance ?? 0}
            </div>
            <div className="text-[11px] text-slate-500">感謝咖啡點</div>
          </div>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">服務分類</h2>
          <span className="text-xs text-slate-400">M3 開放二度人脈搜尋</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {SERVICE_CATEGORIES.map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5"
            >
              <div className="text-sm font-semibold text-slate-900">
                {cat.label}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {cat.description}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
