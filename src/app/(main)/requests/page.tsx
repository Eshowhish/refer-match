import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { RequestsClient } from "@/components/requests/requests-client";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/requests");

  const requests = await requestCardService.listMyRequestCards(session.user.id);

  return <RequestsClient initialRequests={requests} />;
}
