"use server";

import { revalidatePath } from "next/cache";
import { FriendshipSource } from "@prisma/client";
import { auth } from "@/server/auth";
import { friendshipService } from "@/server/services/friendship.service";
import { DomainError } from "@/server/services/provider.service";

export type AcceptInviteResult =
  | { ok: true; alreadyFriends: boolean }
  | { ok: false; error: string };

export async function acceptInviteAction(
  inviterId: string
): Promise<AcceptInviteResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入後再接受好友邀請" };
  }

  try {
    const { created } = await friendshipService.connectFriends(
      session.user.id,
      inviterId,
      FriendshipSource.INVITE_LINK
    );
    revalidatePath(`/invite/${inviterId}`);
    revalidatePath("/profile");
    revalidatePath("/");
    return { ok: true, alreadyFriends: !created };
  } catch (err) {
    if (err instanceof DomainError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "建立好友關係失敗，請稍後再試" };
  }
}
