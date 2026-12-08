"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { feedbackLedgerService } from "@/server/services/feedback-ledger.service";
import { DomainError } from "@/server/services/provider.service";
import type { SubmitFeedbackInput } from "@/lib/validators/feedback";

export type FeedbackActionResult =
  | { ok: true; isPositive: boolean; totalPointsAwarded: number }
  | { ok: false; error: string };

export async function submitFeedbackAction(
  input: SubmitFeedbackInput
): Promise<FeedbackActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const res = await feedbackLedgerService.submitFeedback(
      session.user.id,
      input
    );
    revalidatePath(`/pass/${input.passCode}`);
    revalidatePath("/profile");
    revalidatePath("/pocket");
    revalidatePath("/");
    return {
      ok: true,
      isPositive: res.isPositive,
      totalPointsAwarded: res.totalPointsAwarded,
    };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, error: err.issues[0]?.message ?? "輸入格式不正確" };
    }
    if (err instanceof DomainError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "送出回饋失敗，請稍後再試" };
  }
}
