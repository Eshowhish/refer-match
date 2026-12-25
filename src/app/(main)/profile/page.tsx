import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookmarkCheck, ChevronRight } from "lucide-react";
import { auth, signOut } from "@/server/auth";
import { prisma } from "@/server/db";
import { providerService } from "@/server/services/provider.service";
import { friendshipService } from "@/server/services/friendship.service";
import { unlockPassService } from "@/server/services/unlock-pass.service";
import { feedbackLedgerService } from "@/server/services/feedback-ledger.service";
import { FriendInviteCard } from "@/components/profile/friend-invite-card";
import { RegionEditor } from "@/components/profile/region-editor";
import { ClaimedProviderCard } from "@/components/profile/claimed-provider-card";
import { SelfExpertSetupCard } from "@/components/profile/self-expert-card";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile");

  const [user, claimedProvider, friends, unlockedPasses, ledgerItems, pocketCount] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: {
          displayName: true,
          region: true,
          pointsBalance: true,
        },
      }),
      providerService.getClaimedProvider(session.user.id),
      friendshipService.listFriends(session.user.id),
      unlockPassService.listMyUnlockedPasses(session.user.id),
      feedbackLedgerService.listRewardLedger(session.user.id),
      prisma.endorsement.count({ where: { referrerUserId: session.user.id } }),
    ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="返回首頁"
          className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/60"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-lg font-bold text-slate-900">我的</h1>
      </div>

      {/* User Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-bold text-slate-900">
              {user?.displayName ?? "用戶"}
            </div>
            <RegionEditor initialRegion={user?.region ?? null} />
          </div>
          <div className="rounded-xl bg-amber-50 px-3 py-2 text-right">
            <div className="text-[10px] font-medium text-amber-800">咖啡點</div>
            <div className="text-base font-bold text-amber-700">
              {user?.pointsBalance ?? 0}
            </div>
          </div>
        </div>

        {ledgerItems.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2">
            {ledgerItems.slice(0, 3).map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 py-1.5 text-[11px] text-slate-600"
              >
                <span className="truncate">{entry.reason}</span>
                <span className="shrink-0 font-bold text-amber-700">
                  +{entry.pointsDelta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Self-Expert Profile */}
      {claimedProvider ? (
        <ClaimedProviderCard provider={claimedProvider} />
      ) : (
        <SelfExpertSetupCard
          defaultName={user?.displayName ?? ""}
          defaultRegion={user?.region ?? null}
        />
      )}

      {/* Pocket List Shortcut */}
      <Link
        href="/pocket"
        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-400"
      >
        <div className="flex items-center gap-2.5">
          <BookmarkCheck className="h-4 w-4 text-teal-700" />
          <span className="text-sm font-bold text-slate-900">
            我推薦的熟人名單（{pocketCount}）
          </span>
        </div>
        <ChevronRight className="h-4 w-4 text-slate-400" />
      </Link>

      {/* Friends & Invite */}
      <FriendInviteCard
        userId={session.user.id}
        displayName={user?.displayName}
        friends={friends}
      />

      {/* Unlocked Passes */}
      {unlockedPasses.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-bold text-slate-700">
            已聯絡的專家憑證（{unlockedPasses.length}）
          </h2>
          <ul className="divide-y divide-slate-100">
            {unlockedPasses.map((pass) => (
              <li
                key={pass.leadId}
                className="flex items-center justify-between gap-2 py-2 text-xs"
              >
                <span className="truncate font-semibold text-slate-900">
                  {pass.providerName}
                </span>
                <Link
                  href={`/pass/${pass.passCode}`}
                  className="shrink-0 font-semibold text-teal-700"
                >
                  查看 →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button
          type="submit"
          className="w-full rounded-2xl border border-slate-200 bg-white py-3 text-xs font-semibold text-slate-500 hover:bg-slate-100"
        >
          登出
        </button>
      </form>
    </div>
  );
}
