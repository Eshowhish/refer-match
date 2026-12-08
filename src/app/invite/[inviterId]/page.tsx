import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/server/auth";
import { friendshipService } from "@/server/services/friendship.service";
import { AcceptInviteButton } from "@/components/invite/accept-invite-button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ inviterId: string }>;
}): Promise<Metadata> {
  const { inviterId } = await params;
  const preview = await friendshipService.getInvitePreview(inviterId);

  if (!preview.inviter) {
    return { title: "好友邀請無效｜ReferMatch" };
  }

  return {
    title: `${preview.inviter.displayName} 邀請你加入 ReferMatch 熟人圈`,
    description: `成為 ${preview.inviter.displayName} 的熟人好友，立即搜尋彼此與好友圈推薦的在地好師傅。`,
  };
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ inviterId: string }>;
}) {
  const { inviterId } = await params;
  const session = await auth();
  const preview = await friendshipService.getInvitePreview(
    inviterId,
    session?.user?.id
  );

  if (!preview.inviter) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-base font-bold text-slate-900">
            找不到此好友邀請連結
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

  const { inviter, alreadyFriends, isSelf } = preview;

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-8">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="space-y-2 text-center">
          <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-800">
            ReferMatch 熟人好友邀請
          </span>
          <h1 className="text-xl font-bold text-slate-900">
            {inviter.displayName} 邀請你互通口袋名單
          </h1>
          <p className="text-xs text-slate-500">
            {inviter.region ? `${inviter.region} · ` : ""}
            目前口袋名單收錄 {inviter.pocketCount} 位推薦師傅
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
          成為好友後，你可以直接搜尋對方與對方好友（二度人脈）親自推薦的水電、冷氣、清潔等在地好師傅，不再怕網路假評價。
        </div>

        {isSelf ? (
          <div className="rounded-xl bg-amber-50 p-3.5 text-center text-xs font-medium text-amber-800">
            這是你自己的好友邀請連結，請複製分享給 LINE 好友！
          </div>
        ) : alreadyFriends ? (
          <div className="space-y-3 rounded-xl bg-emerald-50 p-4 text-center">
            <p className="text-sm font-semibold text-emerald-800">
              你們已經是熟人好友囉！
            </p>
            <Link
              href="/"
              className="inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
            >
              前往搜尋熟人名單 →
            </Link>
          </div>
        ) : session?.user?.id ? (
          <AcceptInviteButton
            inviterId={inviter.id}
            inviterName={inviter.displayName}
          />
        ) : (
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`/invite/${inviter.id}`)}`}
            className="block w-full rounded-xl bg-teal-700 py-3 text-center text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            登入並接受好友邀請
          </Link>
        )}
      </div>
    </main>
  );
}
