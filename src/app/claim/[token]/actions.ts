"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/server/auth";
import { DomainError, providerService } from "@/server/services/provider.service";

export type ClaimActionResult =
  | { ok: true; providerName: string }
  | { ok: false; error: string };

export async function claimProviderAction(
  token: string
): Promise<ClaimActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入後再認領名片" };
  }

  try {
    const claimed = await providerService.claimProviderByToken(
      session.user.id,
      token
    );
    revalidatePath(`/claim/${token}`);
    revalidatePath("/profile");
    revalidatePath("/pocket");
    return { ok: true, providerName: claimed.name };
  } catch (err) {
    if (err instanceof DomainError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "認領失敗，請稍後再試" };
  }
}
