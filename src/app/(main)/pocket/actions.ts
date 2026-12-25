"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { DomainError, providerService } from "@/server/services/provider.service";
import type {
  CreateProxyProviderInput,
  UpdateClaimedProviderInput,
  UpdateEndorsementInput,
  UpdatePocketEntryInput,
} from "@/lib/validators/provider";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function formatActionError(err: unknown): string {
  if (err instanceof ZodError) {
    return err.issues[0]?.message ?? "輸入資料格式有誤";
  }
  if (err instanceof DomainError) {
    return err.message;
  }
  return "系統發生錯誤，請稍後再試";
}

export async function createProxyProviderAction(
  input: CreateProxyProviderInput
): Promise<ActionResult<{ providerId: string; mergedExisting: boolean }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const item = await providerService.createProxyProvider(
      session.user.id,
      input
    );
    revalidatePath("/pocket");
    revalidatePath("/");
    return {
      ok: true,
      data: {
        providerId: item.provider.id,
        mergedExisting: item.mergedExisting,
      },
    };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function updateEndorsementAction(
  input: UpdateEndorsementInput
): Promise<ActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.updateEndorsement(session.user.id, input);
    revalidatePath("/pocket");
    revalidatePath("/experts");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function updatePocketEntryAction(
  input: UpdatePocketEntryInput
): Promise<ActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.updatePocketEntry(session.user.id, input);
    revalidatePath("/pocket");
    revalidatePath("/experts");
    revalidatePath("/");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function removeFromPocketListAction(
  endorsementId: string
): Promise<ActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.removeFromPocketList(session.user.id, endorsementId);
    revalidatePath("/pocket");
    revalidatePath("/");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function generateClaimLinkAction(
  providerId: string
): Promise<ActionResult<{ claimPath: string; expiresAt: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    const { token, expiresAt } = await providerService.createClaimToken(
      session.user.id,
      providerId
    );
    return {
      ok: true,
      data: { claimPath: `/claim/${token}`, expiresAt },
    };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function updateClaimedProviderAction(
  input: UpdateClaimedProviderInput
): Promise<ActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.updateClaimedProvider(session.user.id, input);
    revalidatePath("/profile");
    revalidatePath("/pocket");
    revalidatePath("/experts");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}

export async function unclaimProviderAction(
  providerId: string
): Promise<ActionResult<null>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.unclaimProvider(session.user.id, providerId);
    revalidatePath("/profile");
    revalidatePath("/pocket");
    revalidatePath("/");
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: formatActionError(err) };
  }
}
