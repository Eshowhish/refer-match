"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { DomainError } from "@/server/services/provider.service";
import type { CreateRequestCardInput } from "@/lib/validators/request-card";

export type RequestActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function formatError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? "輸入格式不正確";
  }
  if (err instanceof DomainError) {
    return err.message;
  }
  return "操作失敗，請稍後再試";
}

export async function createRequestCardAction(
  input: CreateRequestCardInput
): Promise<RequestActionResult<{ shareToken: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const created = await requestCardService.createRequestCard(
      session.user.id,
      input
    );
    revalidatePath("/requests");
    return { ok: true, data: { shareToken: created.shareToken } };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}

export async function closeRequestCardAction(
  requestId: string
): Promise<RequestActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await requestCardService.closeRequestCard(session.user.id, requestId);
    revalidatePath("/requests");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatError(err) };
  }
}
