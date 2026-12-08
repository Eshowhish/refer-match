"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { DomainError } from "@/server/services/provider.service";
import type {
  RecommendExistingForRequestInput,
  RecommendNewForRequestInput,
} from "@/lib/validators/request-card";

export type PublicRequestActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function formatError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? "輸入資料格式有誤";
  }
  if (err instanceof DomainError) {
    return err.message;
  }
  return "操作失敗，請稍後再試";
}

export async function recommendExistingAction(
  input: RecommendExistingForRequestInput
): Promise<PublicRequestActionResult<{ providerId: string; degreeCreated: 1 | 2 }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const res = await requestCardService.recommendExistingProviderForRequest(
      session.user.id,
      input
    );
    revalidatePath(`/r/${input.shareToken}`);
    revalidatePath("/");
    return { ok: true, data: res };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

export async function recommendNewAction(
  input: RecommendNewForRequestInput
): Promise<PublicRequestActionResult<{ providerId: string; degreeCreated: 1 | 2 }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const res = await requestCardService.recommendNewProviderForRequest(
      session.user.id,
      input
    );
    revalidatePath(`/r/${input.shareToken}`);
    revalidatePath("/pocket");
    revalidatePath("/");
    return { ok: true, data: res };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

export async function recordForwardAction(
  shareToken: string
): Promise<PublicRequestActionResult<{ forwardPath: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const res = await requestCardService.recordForwardIntent(
      shareToken,
      session.user.id
    );
    return { ok: true, data: res };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}
