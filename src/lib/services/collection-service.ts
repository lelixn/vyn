import type { Prisma, Visibility } from "@prisma/client";
import { db } from "@/lib/db";
import { ForbiddenError, NotFoundError } from "./post-service";
import { notify } from "./notification-service";

const include = {
  owner: { select: { id: true, username: true, name: true, image: true } },
  items: {
    orderBy: { position: "asc" as const },
    include: {
      post: {
        include: {
          creator: { select: { username: true, name: true, image: true } },
          images: { orderBy: { position: "asc" as const }, take: 1 },
          category: { select: { name: true, slug: true } },
        },
      },
      image: { select: { id: true, url: true, thumbnailUrl: true } },
    },
  },
  coverAsset: { select: { url: true, thumbnailUrl: true } },
} satisfies Prisma.CollectionInclude;

export type CollectionRecord = Prisma.CollectionGetPayload<{ include: typeof include }>;

async function ensureReadable(collectionId: string, viewerId: string | null) {
  const collection = await db.collection.findUnique({ where: { id: collectionId }, include });
  if (!collection) throw new NotFoundError("Collection not found");
  const readable = collection.visibility !== "PRIVATE" || collection.ownerId === viewerId;
  if (!readable) throw new NotFoundError("Collection not found");
  return collection;
}

async function ensureOwner(collectionId: string, userId: string) {
  const collection = await db.collection.findUnique({ where: { id: collectionId }, select: { ownerId: true } });
  if (!collection || collection.ownerId !== userId) throw new ForbiddenError("You cannot edit this collection");
}

export async function listCollections(viewerId: string | null, username?: string) {
  const owner = username ? await db.user.findUnique({ where: { username }, select: { id: true } }) : null;
  if (username && !owner) throw new NotFoundError("Creator not found");

  return db.collection.findMany({
    where: {
      ...(owner ? { ownerId: owner.id } : viewerId ? { ownerId: viewerId } : {}),
      OR: viewerId && owner
        ? [{ visibility: { not: "PRIVATE" } }, { ownerId: viewerId }]
        : owner
          ? [{ visibility: { not: "PRIVATE" } }]
          : [{ visibility: "PUBLIC" }],
    },
    orderBy: { updatedAt: "desc" },
    include,
  });
}

export async function getCollection(id: string, viewerId: string | null) {
  return ensureReadable(id, viewerId);
}

export async function getSharedCollection(token: string) {
  const collection = await db.collection.findUnique({ where: { shareToken: token }, include });
  if (!collection || collection.visibility === "PRIVATE") throw new NotFoundError("Shared board not found");
  return collection;
}

export async function createCollection(
  userId: string,
  input: { title: string; description?: string; visibility: Visibility; isMoodboard: boolean },
) {
  return db.collection.create({
    data: { ownerId: userId, ...input },
    include,
  });
}

export async function updateCollection(
  id: string,
  userId: string,
  input: Partial<{ title: string; description: string; visibility: Visibility; isMoodboard: boolean; regenerateShareToken: boolean }>,
) {
  await ensureOwner(id, userId);
  return db.collection.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      visibility: input.visibility,
      isMoodboard: input.isMoodboard,
      shareToken: input.regenerateShareToken ? crypto.randomUUID().replace(/-/g, "") : undefined,
    },
    include,
  });
}

export async function deleteCollection(id: string, userId: string) {
  await ensureOwner(id, userId);
  const collection = await db.collection.findUniqueOrThrow({ where: { id }, select: { isDefault: true } });
  if (collection.isDefault) throw new ForbiddenError("The default Saves collection cannot be deleted");
  await db.collection.delete({ where: { id } });
}

export async function addCollectionItem(
  id: string,
  userId: string,
  input: { postId?: string; imageId?: string; note?: string; kind: "IMAGE" | "TEXT" },
) {
  await ensureOwner(id, userId);
  const position = await db.collectionItem.count({ where: { collectionId: id } });
  const item = await db.collectionItem.create({
    data: {
      collectionId: id,
      addedById: userId,
      position,
      postId: input.postId,
      imageId: input.imageId,
      note: input.note,
      kind: input.kind,
    },
    include: { post: true },
  });
  if (input.postId && item.post) {
    await notify({
      userId: item.post.creatorId,
      actorId: userId,
      type: "COLLECTION",
      postId: input.postId,
      collectionId: id,
    });
  }
  return item;
}

export async function reorderCollectionItems(id: string, userId: string, orderedIds: string[]) {
  await ensureOwner(id, userId);
  const existing = await db.collectionItem.findMany({ where: { collectionId: id }, select: { id: true } });
  const allowed = new Set(existing.map((item) => item.id));
  if (orderedIds.some((itemId) => !allowed.has(itemId))) throw new ForbiddenError("Invalid item in reorder");
  await db.$transaction(orderedIds.map((itemId, position) =>
    db.collectionItem.update({ where: { id: itemId }, data: { position } }),
  ));
  return db.collectionItem.findMany({ where: { collectionId: id }, orderBy: { position: "asc" } });
}

export async function removeCollectionItem(id: string, itemId: string, userId: string) {
  await ensureOwner(id, userId);
  const item = await db.collectionItem.findFirst({ where: { id: itemId, collectionId: id }, select: { id: true } });
  if (!item) throw new NotFoundError("Item not found");
  await db.collectionItem.delete({ where: { id: itemId } });
}

export async function setCollectionCover(id: string, userId: string, input: { imageId?: string; url?: string }) {
  await ensureOwner(id, userId);
  let coverImage = input.url;
  if (input.imageId) {
    const image = await db.image.findUnique({ where: { id: input.imageId }, select: { url: true } });
    if (!image) throw new NotFoundError("Image not found");
    coverImage = image.url;
  }
  return db.collection.update({
    where: { id },
    data: { coverImage, coverImageId: input.imageId ?? null },
    include,
  });
}
