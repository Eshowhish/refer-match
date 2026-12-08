import { redirect } from "next/navigation";
import { auth } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function PocketPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pocket");

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h1 className="text-base font-bold text-slate-900">我的口袋名單</h1>
      <p className="mt-1.5 text-sm text-slate-600">
        即將在 M2 開放：30 秒新增信任的師傅代建名片、管理推薦層級與認領連結。
      </p>
    </div>
  );
}
