import { redirect } from "next/navigation";
import { auth, signOut } from "@/server/auth";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/profile");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      displayName: true,
      region: true,
      pointsBalance: true,
      email: true,
    },
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="text-xs text-slate-500">個人檔案</div>
        <h1 className="mt-1 text-lg font-bold text-slate-900">
          {user?.displayName ?? "用戶"}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          常用地區：{user?.region ?? "尚未設定"}
        </p>
        <div className="mt-4 rounded-xl bg-amber-50 p-3.5">
          <div className="text-xs text-amber-800">感謝咖啡金點數餘額</div>
          <div className="mt-0.5 text-2xl font-bold text-amber-700">
            {user?.pointsBalance ?? 0} 點
          </div>
        </div>
      </div>

      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button
          type="submit"
          className="w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          登出帳號
        </button>
      </form>
    </div>
  );
}
