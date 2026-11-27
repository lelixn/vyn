import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { VisualDiscovery } from "@/components/discover/visual-discovery";

export const metadata: Metadata = {
  title: "VYN Discover",
  description: "Search open image libraries and the VYN community in one place, then carry references into the canvas.",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string }>;

export default async function DiscoverPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const session = await getServerSession(authOptions);

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-20 pt-8 sm:px-6 lg:px-10">
      <VisualDiscovery initialQuery={params.q ?? ""} signedIn={Boolean(session)} />
    </div>
  );
}
