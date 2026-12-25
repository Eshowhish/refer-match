import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { graphSearchService } from "@/server/services/graph-search.service";
import { ExpertsClient } from "@/components/experts/experts-client";

export const dynamic = "force-dynamic";

export default async function ExpertsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; area?: string; q?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/experts");

  const params = await searchParams;
  const category = params.category ?? "";
  const area = params.area ?? "";
  const keyword = params.q ?? "";

  const [user, results] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { region: true },
    }),
    graphSearchService.searchTrustedNetwork({
      seekerUserId: session.user.id,
      category: category || undefined,
      serviceArea: area || undefined,
      keyword: keyword || undefined,
    }),
  ]);

  return (
    <ExpertsClient
      results={results}
      initialCategory={category}
      initialArea={area}
      initialKeyword={keyword}
      userRegion={user?.region ?? null}
    />
  );
}
