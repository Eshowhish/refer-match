"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { isValidServiceArea } from "@/lib/taxonomy";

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
  revalidatePath("/");
  return { ok: true };
}
