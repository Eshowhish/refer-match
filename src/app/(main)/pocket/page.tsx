import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { providerService } from "@/server/services/provider.service";
import { PocketListClient } from "@/components/pocket/pocket-list-client";

export const dynamic = "force-dynamic";

export default async function PocketPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/pocket");

  const items = await providerService.listPocketList(session.user.id);

  return <PocketListClient initialItems={items} />;
}
