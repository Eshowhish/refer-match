"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/server/auth";
import { notificationService } from "@/server/services/notification.service";

export async function markAllNotificationsReadAction() {
  const session = await auth();
  if (!session?.user?.id) return;

  await notificationService.markAllAsRead(session.user.id);
  revalidatePath("/notifications");
  revalidatePath("/");
}
