import { redirect } from "next/navigation";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/requests");

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h1 className="text-base font-bold text-slate-900">求推薦卡</h1>
      <p className="mt-1.5 text-sm text-slate-600">
        即將在 M4 開放：一鍵產生 LINE 求推薦卡連結，讓好友免裝 App 直接推薦或轉傳。
      </p>
    </div>
  );
}
