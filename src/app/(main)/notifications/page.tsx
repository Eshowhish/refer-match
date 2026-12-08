import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { auth } from "@/server/auth";
import { notificationService } from "@/server/services/notification.service";
import { markAllNotificationsReadAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/notifications");

  const notifications = await notificationService.listNotifications(
    session.user.id
  );
  const hasUnread = notifications.some((n) => !n.readAt);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Bell className="h-4 w-4 text-teal-700" />
          <h1 className="text-lg font-bold text-slate-900">站內通知</h1>
        </div>
        {hasUnread && (
          <form action={markAllNotificationsReadAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              全部已讀
            </button>
          </form>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">目前沒有新通知</p>
          <p className="mt-1 text-xs text-slate-500">
            當有好友透過你的推薦解鎖師傅，或回覆你的求推薦卡時，都會顯示在這裡。
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((item) => (
            <li
              key={item.id}
              className={`rounded-2xl border p-4 ${
                item.readAt
                  ? "border-slate-200 bg-white"
                  : "border-teal-200 bg-teal-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {item.title}
                </h2>
                {!item.readAt && (
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {item.body}
              </p>
              {item.linkHref && (
                <Link
                  href={item.linkHref}
                  className="mt-2 inline-block text-xs font-semibold text-teal-700 hover:underline"
                >
                  查看詳情 →
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
