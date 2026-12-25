"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { DomainError } from "@/server/services/provider.service";
import type { SelfPitchForRequestInput } from "@/lib/validators/request-card";

export type JobActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function selfPitchAction(
  input: SelfPitchForRequestInput
): Promise<JobActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await requestCardService.selfPitchForRequest(session.user.id, input);
    revalidatePath("/jobs");
    revalidatePath("/experts");
    revalidatePath("/profile");
    return { ok: true };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, error: err.issues[0]?.message ?? "輸入格式有誤" };
    }
    if (err instanceof DomainError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "送出自薦失敗，請稍後再試" };
  }
}
