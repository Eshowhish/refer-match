import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { notificationService } from "@/server/services/notification.service";
import { AppHeader } from "@/components/layout/app-header";

export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const [currentUser, unreadCount] = session?.user?.id
    ? await Promise.all([
        prisma.user.findUnique({
          where: { id: session.user.id },
          select: { displayName: true },
        }),
        notificationService.getUnreadCount(session.user.id),
      ])
    : [null, 0];

  return (
    <>
      <AppHeader
        displayName={currentUser?.displayName ?? null}
        unreadCount={unreadCount}
      />
      <main className="flex flex-1 flex-col px-4 py-4">{children}</main>
    </>
  );
}
