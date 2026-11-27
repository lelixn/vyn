import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSharedCollection } from "@/lib/services/collection-service";
import { NotFoundError } from "@/lib/services/post-service";
import { CollectionBoard } from "@/components/collections/collection-board";

export const dynamic = "force-dynamic";
type Params = Promise<{ token: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { token } = await params;
  const collection = await getSharedCollection(token).catch(() => null);
  return { title: `VYN · ${collection?.title ?? "Shared collection"}`, description: collection?.description ?? "A shared VYN collection." };
}

export default async function SharedCollectionPage({ params }: { params: Params }) {
  const { token } = await params;
  let collection;
  try { collection = await getSharedCollection(token); }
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
        isOwner={false}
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
