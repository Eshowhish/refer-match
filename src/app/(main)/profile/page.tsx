import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/server/auth";
import { prisma } from "@/server/db";
import { providerService } from "@/server/services/provider.service";
import { friendshipService } from "@/server/services/friendship.service";
import { unlockPassService } from "@/server/services/unlock-pass.service";
import { feedbackLedgerService } from "@/server/services/feedback-ledger.service";
import { getCategoryLabel } from "@/lib/taxonomy";
import { FriendInviteCard } from "@/components/profile/friend-invite-card";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile");

  const [user, claimedProvider, friends, unlockedPasses, ledgerItems] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          displayName: true,
          region: true,
          pointsBalance: true,
          email: true,
        },
      }),
      providerService.getClaimedProvider(session.user.id),
      friendshipService.listFriends(session.user.id),
      unlockPassService.listMyUnlockedPasses(session.user.id),
      feedbackLedgerService.listRewardLedger(session.user.id),
    ]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="text-xs text-slate-500">個人檔案</div>
        <h1 className="mt-1 text-lg font-bold text-slate-900">
          {user?.displayName ?? "用戶"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          常用地區：{user?.region ?? "尚未設定"}
        </p>
        <div className="mt-4 rounded-xl bg-amber-50 p-3.5">
          <div className="text-xs text-amber-800">感謝咖啡金點數餘額</div>
          <div className="mt-0.5 text-2xl font-bold text-amber-700">
            {user?.pointsBalance ?? 0} 點
          </div>
          {ledgerItems.length > 0 && (
            <ul className="mt-3 divide-y divide-amber-200/60 border-t border-amber-200/60 pt-2">
              {ledgerItems.slice(0, 5).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-2 py-1.5 text-[11px]"
                >
                  <span className="text-amber-900/90">{entry.reason}</span>
                  <span className="shrink-0 font-bold text-amber-800">
                    +{entry.pointsDelta}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <FriendInviteCard userId={session.user.id} friends={friends} />

      {unlockedPasses.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">
            我解鎖的熟人引薦憑證（{unlockedPasses.length}）
          </h2>
          <ul className="divide-y divide-slate-100">
            {unlockedPasses.map((pass) => (
              <li
                key={pass.leadId}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900">
                    {pass.providerName}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    憑證 {pass.passCode} · 引薦：{pass.connectorNames.join(" → ")}
                  </div>
                </div>
                <Link
                  href={`/pass/${pass.passCode}`}
                  className="shrink-0 rounded-lg bg-teal-50 px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-100"
                >
                  查看 →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {claimedProvider && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800">
              已認領的師傅名片
            </span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
              {claimedProvider.status === "ACTIVE" ? "接案中" : "已停權"}
            </span>
          </div>
          <h2 className="mt-1.5 text-base font-bold text-slate-900">
            {claimedProvider.name}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1">
            {claimedProvider.categories.map((cat) => (
              <span
                key={cat}
                className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {getCategoryLabel(cat)}
              </span>
            ))}
            {claimedProvider.serviceAreas.map((area) => (
              <span
                key={area}
                className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
              >
                {area}
              </span>
            ))}
          </div>
          <div className="mt-2.5 text-xs text-slate-600">
            {claimedProvider.phone && <div>電話：{claimedProvider.phone}</div>}
            {claimedProvider.lineContact && (
              <div>LINE：{claimedProvider.lineContact}</div>
            )}
          </div>
        </div>
      )}

      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button
          type="submit"
          className="w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          登出帳號
        </button>
      </form>
    </div>
  );
}
