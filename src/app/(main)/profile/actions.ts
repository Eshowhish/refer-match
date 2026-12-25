"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { isValidServiceArea } from "@/lib/taxonomy";
import { providerService } from "@/server/services/provider.service";
import type { UpsertSelfExpertInput } from "@/lib/validators/provider";

export type ProfileActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateUserRegionAction(
  region: string
): Promise<ProfileActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  if (region && !isValidServiceArea(region)) {
    return { ok: false, error: "請選擇有效的服務地區" };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { region: region || null },
  });

  revalidatePath("/profile");
  revalidatePath("/experts");
  revalidatePath("/");
  return { ok: true };
}

export async function upsertSelfExpertAction(
  input: UpsertSelfExpertInput
): Promise<ProfileActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "請先登入" };
  }

  try {
    await providerService.upsertSelfExpertProfile(session.user.id, input);
    revalidatePath("/profile");
    revalidatePath("/experts");
    revalidatePath("/jobs");
    return { ok: true };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, error: err.issues[0]?.message ?? "輸入格式不正確" };
    }
    return { ok: false, error: "儲存專長名片失敗" };
  }
}
