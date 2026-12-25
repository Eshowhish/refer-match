import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { requestCardService } from "@/server/services/request-card.service";
import { providerService } from "@/server/services/provider.service";
import { JobsClient } from "@/components/jobs/jobs-client";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/jobs");

  const [networkJobs, myRequests, myPocketList, myExpertProfile] =
    await Promise.all([
      requestCardService.listNetworkJobs(session.user.id),
      requestCardService.listMyRequestCards(session.user.id),
      providerService.listPocketList(session.user.id),
      providerService.getClaimedProvider(session.user.id),
    ]);

  return (
    <JobsClient
      networkJobs={networkJobs}
      myRequests={myRequests}
      myPocketList={myPocketList}
      myExpertProfile={myExpertProfile}
    />
  );
}
