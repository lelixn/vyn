import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getCollection } from "@/lib/services/collection-service";
import { NotFoundError } from "@/lib/services/post-service";
import { CollectionBoard } from "@/components/collections/collection-board";

export const dynamic = "force-dynamic";
type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const collection = await getCollection(id, null).catch(() => null);
  return { title: `VYN · ${collection?.title ?? "Collection"}`, description: collection?.description ?? "A collection on VYN." };
}

export default async function CollectionPage({ params }: { params: Params }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  let collection;
  try { collection = await getCollection(id, session?.user?.id ?? null); }
  catch (error) { if (error instanceof NotFoundError) notFound(); throw error; }

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-10 sm:px-6 lg:px-10">
      <CollectionBoard
        collectionId={collection.id}
        title={collection.title}
        description={collection.description}
        visibility={collection.visibility}
        shareToken={collection.shareToken}
        isMoodboard={collection.isMoodboard}
        isOwner={collection.ownerId === session?.user?.id}
        items={collection.items.map((item) => ({
          id: item.id,
          kind: item.kind,
          note: item.note,
          position: item.position,
          post: item.post ? {
            id: item.post.id,
            title: item.post.title,
            creator: { username: item.post.creator.username, name: item.post.creator.name },
            images: item.post.images.map((image) => ({ url: image.url, thumbnailUrl: image.thumbnailUrl, width: image.width, height: image.height })),
            category: { name: item.post.category.name },
          } : null,
        }))}
      />
    </div>
  );
}
