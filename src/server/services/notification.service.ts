import { NotificationType, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import type { NotificationDTO } from "@/server/dto/pass.dto";

function formatNotification(row: {
  id: string;
  type: NotificationType;
  payload: unknown;
  readAt: Date | null;
  createdAt: Date;
}): NotificationDTO {
  const p = (row.payload ?? {}) as Record<string, unknown>;
  let title = "系統通知";
  let body = "";
  let linkHref: string | null = null;

  switch (row.type) {
    case NotificationType.PASS_UNLOCKED: {
      const seekerName = String(p.seekerName ?? "熟人好友");
      const providerName = String(p.providerName ?? "師傅");
      const passCode = typeof p.passCode === "string" ? p.passCode : null;
      title = `${seekerName} 透過你的引薦解鎖了師傅`;
      body = `對方已取得「${providerName}」聯絡方式並產生引薦憑證${passCode ? `（${passCode}）` : ""}。`;
      linkHref = passCode ? `/pass/${passCode}` : null;
      break;
    }
    case NotificationType.REQUEST_RECOMMENDED: {
      const recommenderName = String(p.recommenderName ?? "熟人好友");
      const providerName = String(p.providerName ?? "好師傅");
      title = `${recommenderName} 回覆了你的求推薦卡`;
      body = `對方推薦了「${providerName}」，現在可以在首頁搜尋並解鎖聯絡方式！`;
      linkHref = "/";
      break;
    }
    case NotificationType.JOB_COMPLETED: {
      const providerName = String(p.providerName ?? "師傅");
      title = `引薦服務已完工`;
      body = `透過你引薦的「${providerName}」已完成服務並獲得正面好評！`;
      break;
    }
    case NotificationType.POINTS_CREDITED: {
      const points = Number(p.pointsDelta ?? 0);
      const reason = String(p.reason ?? "感謝引薦");
      title = `獲得 ${points} 點感謝咖啡金`;
      body = reason;
      linkHref = "/profile";
      break;
    }
  }

  return {
    id: row.id,
    type: row.type,
    title,
    body,
    linkHref,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class NotificationService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async getUnreadCount(userId: string): Promise<number> {
    return this.db.notification.count({
      where: { userId, readAt: null },
    });
  }

  async listNotifications(
    userId: string,
    limit = 30
  ): Promise<NotificationDTO[]> {
    const rows = await this.db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        type: true,
        payload: true,
        readAt: true,
        createdAt: true,
      },
    });

    return rows.map(formatNotification);
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.db.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}

export const notificationService = new NotificationService();
