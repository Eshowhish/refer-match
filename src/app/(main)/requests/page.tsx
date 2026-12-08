import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { isValidCategory, isValidServiceArea } from "@/lib/taxonomy";
import { RequestsClient } from "@/components/requests/requests-client";

export const dynamic = "force-dynamic";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; area?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/requests");

  const [requests, params] = await Promise.all([
    requestCardService.listMyRequestCards(session.user.id),
    searchParams,
  ]);

  const prefillCategory =
    params.category && isValidCategory(params.category)
      ? params.category
      : undefined;
  const prefillArea =
    params.area && isValidServiceArea(params.area) ? params.area : undefined;

  return (
    <RequestsClient
      initialRequests={requests}
      prefillCategory={prefillCategory}
      prefillArea={prefillArea}
    />
  );
}
