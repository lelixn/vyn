import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, LayoutGrid } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { CreateCollectionButton } from "@/components/collections/create-collection-button";
import { LocalBookmarks } from "@/components/collections/local-bookmarks";
import { Avatar, Badge, EmptyState, SectionHeading } from "@/components/ui/display";

export const metadata: Metadata = {
  title: "VYN Collections",
  description: "Organize visual references into VYN collections and moodboards.",
};
export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const session = await getServerSession(authOptions);
  const collections = await db.collection.findMany({
    where: session ? { OR: [{ ownerId: session.user.id }, { visibility: "PUBLIC" }] } : { visibility: "PUBLIC" },
    orderBy: { updatedAt: "desc" },
    take: 60,
    include: {
      owner: { select: { username: true, name: true, image: true } },
      items: { orderBy: { position: "asc" as const }, take: 6, include: { post: { include: { images: { take: 1, orderBy: { position: "asc" as const } } } } } },
      _count: { select: { items: true } },
    },
  });

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 lg:px-10">
      <div className="mb-10 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow">Organize what matters</span>
           <h1 className="mt-3 font-display text-5xl sm:text-6xl">VYN Collections</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">Boards, moodboards and reference libraries. Drag things into place, leave notes, and share the ones worth opening.</p>
        </div>
        {session ? <CreateCollectionButton /> : null}
      </div>

      {!session ? <LocalBookmarks /> : null}

      {collections.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((collection) => {
            const images = collection.items.flatMap((item) => item.post?.images ?? []).slice(0, 4);
            const cover = collection.coverImage ?? images[0]?.thumbnailUrl;
            return (
              <Link key={collection.id} href={`/collections/${collection.id}`} className="group border border-line bg-surface p-3 transition hover:border-ink">
                <div className="relative h-56 overflow-hidden bg-canvas">
                  {cover ? <Image src={cover} alt="" fill sizes="33vw" className="object-cover transition duration-500 group-hover:scale-105" /> : <div className="studio-grid h-full" />}
                  <div className="absolute left-3 top-3 flex items-center gap-2">
                    <Badge className="bg-surface/90">{collection.isMoodboard ? <><LayoutGrid size={11} className="mr-1 inline" />Moodboard</> : "Collection"}</Badge>
                    {collection.visibility === "PRIVATE" ? <Badge className="bg-surface/90">Private</Badge> : null}
                  </div>
                </div>
                <div className="mt-4 px-1 pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-2xl leading-tight">{collection.title}</h2>
                    <ArrowUpRight size={18} className="mt-1 text-muted transition group-hover:text-signal-text" />
                  </div>
                  {collection.description ? <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{collection.description}</p> : null}
                  <div className="mt-5 flex items-center justify-between border-t border-line pt-3">
                    <span className="flex items-center gap-2 text-xs text-muted">
                      <Avatar src={collection.owner.image} name={collection.owner.name ?? collection.owner.username} size={20} /> @{collection.owner.username}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{collection._count.items} items</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No collections yet"
          description="Start a board, save a few references, and arrange them into something that feels like you."
          action={session ? <CreateCollectionButton /> : null}
        />
      )}

      <section className="mt-20">
        <SectionHeading eyebrow="Shared with the community" title="Public boards" description="A quiet look into how other creators organize their thinking." />
      </section>
    </div>
  );
}
