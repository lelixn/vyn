import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { listFeed } from "@/lib/services/post-service";
import { serializePost } from "@/lib/serialize";
import { ExploreFeed } from "@/components/discover/explore-feed";
import { feedQuerySchema } from "@/lib/validation";

export const metadata: Metadata = { title: "VYN Explore", description: "Search and discover visual references from creators worldwide on VYN." };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ tab?: string; category?: string; q?: string; tag?: string }>;

export default async function ExplorePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const session = await getServerSession(authOptions);
  const parsed = feedQuerySchema.safeParse({
    tab: params.tab ?? "latest",
    category: params.category,
    q: params.q,
    tag: params.tag,
    limit: 24,
  });
  const [feed, categories] = await Promise.all([
    listFeed(parsed.success ? parsed.data : { tab: "latest", limit: 24 }, session?.user?.id ?? null),
    db.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { posts: { where: { status: "PUBLISHED", visibility: "PUBLIC" } } } } },
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 lg:px-10">
      <div className="mb-8 flex flex-col gap-4 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
           <span className="eyebrow">VYN / The visual atlas</span>
           <h1 className="mt-3 font-display text-5xl sm:text-6xl">VYN Explore</h1>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          A living index of visual references. Filter by discipline, follow a thread, and save what you want to return to.
        </p>
      </div>

      <ExploreFeed
        initialPosts={feed.posts.map(serializePost)}
        initialCursor={feed.nextCursor}
        categories={categories}
        initialTab={parsed.success ? parsed.data.tab : "latest"}
        initialCategory={params.category ?? ""}
        initialQuery={params.q ?? ""}
        signedIn={Boolean(session)}
      />
    </div>
  );
}
