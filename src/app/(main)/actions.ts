"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/server/auth";
import { unlockPassService } from "@/server/services/unlock-pass.service";
import { DomainError } from "@/server/services/provider.service";

export type UnlockActionResult =
  | { ok: true; passCode: string; reused: boolean }
  | { ok: false; error: string };

export async function unlockProviderAction(
  providerId: string
): Promise<UnlockActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const res = await unlockPassService.unlockProvider(
      session.user.id,
      providerId
    );
    revalidatePath("/");
    revalidatePath("/profile");
    return { ok: true, passCode: res.passCode, reused: res.reused };
  } catch (err) {
    if (err instanceof DomainError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "解鎖失敗，請稍後再試" };
  }
}
