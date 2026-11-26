import { Prisma, type Visibility } from "@prisma/client";
import { db } from "@/lib/db";
import { assertSafeSubmissionText, containsBlockedContent } from "@/lib/content-safety";
import { getTransparentRecommendations } from "@/lib/recommendations/engine";
import { decodeCursor, encodeCursor, slugify } from "@/lib/utils";
import type { UploadInput } from "./upload-service";
import { deleteStoredKeys, uploadPostImages } from "./upload-service";

export class NotFoundError extends Error {}
export class ForbiddenError extends Error {}

const postInclude = {
  category: { select: { id: true, name: true, slug: true, color: true } },
  creator: { select: { id: true, username: true, name: true, image: true, bio: true } },
  images: { orderBy: { position: "asc" as const } },
  tags: { include: { tag: { select: { name: true, slug: true } } } },
} satisfies Prisma.PostInclude;

export type PostRecord = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export interface PostView extends PostRecord {
  likedByViewer: boolean;
  savedByViewer: boolean;
}

function publicContentSafe(post: PostRecord) {
  return !containsBlockedContent([
    post.title,
    post.description,
    post.tags.map((row) => row.tag.name),
    post.images.map((image) => image.altText),
  ]);
}

export interface CreatePostInput {
  title: string;
  description?: string;
  categoryId: string;
  tags: string[];
  visibility: Visibility;
  sourceUrl?: string;
  attribution?: string;
  publish: boolean;
  files: UploadInput[];
}

async function attachViewerFlags(posts: PostRecord[], viewerId: string | null): Promise<PostView[]> {
  if (!viewerId || !posts.length) {
    return posts.map((post) => ({ ...post, likedByViewer: false, savedByViewer: false }));
  }
  const ids = posts.map((post) => post.id);
  const [likes, saves] = await Promise.all([
    db.like.findMany({ where: { userId: viewerId, postId: { in: ids } }, select: { postId: true } }),
    db.collectionItem.findMany({
      where: { addedById: viewerId, postId: { in: ids }, kind: "IMAGE" },
      select: { postId: true },
    }),
  ]);
  const liked = new Set(likes.map((row) => row.postId));
  const saved = new Set(saves.map((row) => row.postId));
  return posts.map((post) => ({
    ...post,
    likedByViewer: liked.has(post.id),
    savedByViewer: saved.has(post.id),
  }));
}

export async function attachViewerFlagsPublic(ids: string[], viewerId: string | null): Promise<PostView[]> {
  if (!ids.length) return [];
  const posts = await db.post.findMany({
    where: { id: { in: ids }, status: "PUBLISHED", visibility: { not: "PRIVATE" } },
    include: postInclude,
  });
  const byId = new Map(posts.map((post) => [post.id, post]));
  return attachViewerFlags(
    ids.map((id) => byId.get(id)).filter((post): post is PostRecord => post !== undefined && publicContentSafe(post)),
    viewerId,
  );
}

async function resolveTags(names: string[]) {
  const tags = [];
  for (const name of names.slice(0, 12)) {
    const slug = slugify(name);
    if (!slug) continue;
    const tag = await db.tag.upsert({
      where: { slug },
      create: { name: name.trim().slice(0, 40), slug },
      update: { usageCount: { increment: 1 } },
    });
    tags.push(tag.id);
  }
  return tags;
}

export async function createPost(userId: string, input: CreatePostInput): Promise<PostView> {
  assertSafeSubmissionText([
    input.title,
    input.description,
    input.tags,
    input.attribution,
    input.files.map((file) => file.name),
  ]);
  const category = await db.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
  if (!category) throw new NotFoundError("Category not found");

  const tagIds = await resolveTags(input.tags);
  const post = await db.post.create({
    data: {
      title: input.title,
      description: input.description,
      categoryId: input.categoryId,
      creatorId: userId,
      visibility: input.visibility,
      sourceUrl: input.sourceUrl,
      attribution: input.attribution,
       status: input.publish ? "PENDING_REVIEW" : "DRAFT",
       publishedAt: null,
      tags: { create: tagIds.map((tagId) => ({ tagId })) },
    },
  });

  try {
    await uploadPostImages(userId, post.id, input.files);
  } catch (error) {
    const stored = await db.image.findMany({ where: { postId: post.id }, select: { storageKey: true } });
    await deleteStoredKeys(stored.map((row) => row.storageKey));
    await db.post.delete({ where: { id: post.id } });
    throw error;
  }

  return (await attachViewerFlags([await db.post.findUniqueOrThrow({ where: { id: post.id }, include: postInclude })], userId))[0]!;
}

export async function getPost(id: string, viewerId: string | null): Promise<PostView> {
  const post = await db.post.findUnique({ where: { id }, include: postInclude });
  if (!post) throw new NotFoundError("Post not found");
  const isOwner = viewerId === post.creatorId;
  const isPrivileged = viewerId
    ? (await db.user.findUnique({ where: { id: viewerId }, select: { role: true } }))?.role !== "USER"
    : false;
  if (!isOwner && !isPrivileged && (post.status !== "PUBLISHED" || post.visibility === "PRIVATE")) {
    throw new NotFoundError("Post not found");
  }
  if (!isOwner && !isPrivileged && !publicContentSafe(post)) throw new NotFoundError("Post not found");
  return (await attachViewerFlags([post], viewerId))[0]!;
}

export async function incrementView(id: string, viewerId: string | null) {
  const post = await db.post.findUnique({ where: { id }, select: { creatorId: true, status: true, visibility: true } });
  if (!post || post.status !== "PUBLISHED" || post.visibility === "PRIVATE" || post.creatorId === viewerId) return;
  await db.post.update({ where: { id }, data: { viewCount: { increment: 1 } } });
}

export async function updatePost(id: string, userId: string, input: Partial<CreatePostInput>) {
  const existing = await db.post.findUnique({ where: { id }, select: { creatorId: true } });
  if (!existing || existing.creatorId !== userId) throw new ForbiddenError("You cannot edit this post");
  assertSafeSubmissionText([
    input.title,
    input.description,
    input.tags,
    input.attribution,
    ...(input.files ?? []).map((file) => file.name),
  ]);
  const { files: _files, ...data } = input;
  await db.post.update({
    where: { id },
    data: {
      title: data.title,
      description: data.description,
      categoryId: data.categoryId,
      visibility: data.visibility,
      sourceUrl: data.sourceUrl,
      attribution: data.attribution,
       status: data.publish === undefined ? undefined : data.publish ? "PENDING_REVIEW" : "DRAFT",
       publishedAt: data.publish ? null : data.publish === false ? null : undefined,
    },
  });
  if (data.tags) {
    await db.postTag.deleteMany({ where: { postId: id } });
    const tagIds = await resolveTags(data.tags);
    await db.postTag.createMany({ data: tagIds.map((tagId) => ({ postId: id, tagId })) });
  }
  if (input.files?.length) {
    const images = await db.image.findMany({ where: { postId: id }, select: { storageKey: true } });
    await deleteStoredKeys(images.flatMap((image) => [image.storageKey, `${image.storageKey}.thumb.webp`]));
    await db.image.deleteMany({ where: { postId: id } });
    await uploadPostImages(userId, id, input.files);
  }
  return getPost(id, userId);
}

export async function removePost(id: string, userId: string) {
  const post = await db.post.findUnique({ where: { id }, select: { creatorId: true } });
  if (!post || post.creatorId !== userId) throw new ForbiddenError("You cannot remove this post");
  await db.post.update({ where: { id }, data: { status: "REMOVED", visibility: "PRIVATE" } });
}

export interface FeedOptions {
  tab: "trending" | "latest" | "for-you";
  category?: string;
  tag?: string;
  q?: string;
  cursor?: string;
  limit: number;
}

export async function listFeed(options: FeedOptions, viewerId: string | null) {
  const { tab, category, tag, q, limit } = options;
  const decoded = decodeCursor<{ createdAt?: string; offset?: number }>(options.cursor ?? null);

  let rankedIds: string[] | undefined;
  let offset = decoded?.offset ?? 0;

  if (tab === "for-you" && viewerId) {
    rankedIds = await getTransparentRecommendations(viewerId, limit + 1, offset);
  } else if (tab !== "latest") {
    offset = decoded?.offset ?? 0;
  }

  if (rankedIds) {
    const posts = await attachViewerFlags(
      (await db.post.findMany({
        where: { id: { in: rankedIds }, status: "PUBLISHED" },
        include: postInclude,
      })).filter(publicContentSafe),
      viewerId,
    );
    const byId = new Map(posts.map((post) => [post.id, post]));
    const ordered = rankedIds.map((id) => byId.get(id)).filter((post): post is PostView => Boolean(post));
    const hasMore = ordered.length > limit;
    const page = ordered.slice(0, limit);
    return { posts: page, nextCursor: hasMore ? encodeCursor({ offset: offset + limit }) : null };
  }

  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."status" = 'PUBLISHED'`,
    Prisma.sql`(p."visibility" = 'PUBLIC' OR p."creatorId" = ${viewerId ?? ""})`,
  ];
  if (decoded?.createdAt && tab === "latest") {
    conditions.push(Prisma.sql`p."createdAt" < ${new Date(decoded.createdAt)}`);
  }
  if (category) {
    conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM "Category" c WHERE c.id = p."categoryId" AND c.slug = ${category})`);
  }
  if (tag) {
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "PostTag" pt JOIN "Tag" t ON t.id = pt."tagId"
      WHERE pt."postId" = p.id AND t.slug = ${slugify(tag)}
    )`);
  }
  if (q) {
    conditions.push(Prisma.sql`(p."search_vector" @@ websearch_to_tsquery('english', ${q}) OR p."title" ILIKE ${`%${q}%`})`);
  }

  const orderBy = tab === "trending"
    ? Prisma.sql`ORDER BY (p."likeCount" + p."saveCount" * 2 + p."viewCount" * 0.1) DESC, p."createdAt" DESC`
    : Prisma.sql`ORDER BY p."createdAt" DESC, p.id DESC`;
  const offsetSql = tab === "trending" && offset ? Prisma.sql`OFFSET ${offset}` : Prisma.empty;

  const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT p.id FROM "Post" p
    WHERE ${Prisma.join(conditions, " AND ")}
    ${orderBy}
    LIMIT ${limit + 1}
    ${offsetSql}
  `);

  const hasMore = rows.length > limit;
  const ids = rows.slice(0, limit).map((row) => row.id);
  const posts = await attachViewerFlags(
    (await db.post.findMany({ where: { id: { in: ids } }, include: postInclude })).filter(publicContentSafe),
    viewerId,
  );
  const byId = new Map(posts.map((post) => [post.id, post]));
  const ordered = ids.map((id) => byId.get(id)).filter((post): post is PostView => Boolean(post));
  const last = ordered.at(-1);
  const nextCursor = hasMore
    ? encodeCursor(tab === "latest" ? { createdAt: (last?.createdAt ?? new Date()).toISOString() } : { offset: offset + limit })
    : null;

  return { posts: ordered, nextCursor };
}

export async function getRelatedPosts(postId: string, viewerId: string | null, limit = 12) {
  const post = await getPost(postId, viewerId);
  const tagIds = post.tags.map((row) => row.tagId ?? row.tag.slug);
  const rows = await db.$queryRaw<Array<{ id: string; score: number }>>(Prisma.sql`
    SELECT p.id, (
      CASE WHEN p."categoryId" = ${post.categoryId} THEN 3 ELSE 0 END +
      (SELECT count(*) FROM "PostTag" pt WHERE pt."postId" = p.id AND pt."tagId" IN (${Prisma.join(tagIds.length ? tagIds.map((id) => Prisma.sql`${id}`) : [Prisma.sql`''`])})) * 2
    )::float AS score
    FROM "Post" p
    WHERE p.id <> ${postId} AND p."status" = 'PUBLISHED' AND p."visibility" = 'PUBLIC'
    ORDER BY score DESC, p."createdAt" DESC
    LIMIT ${limit}
  `);
  const posts = await attachViewerFlags(
    (await db.post.findMany({ where: { id: { in: rows.map((row) => row.id) } }, include: postInclude })).filter(publicContentSafe),
    viewerId,
  );
  const byId = new Map(posts.map((item) => [item.id, item]));
  return rows.map((row) => byId.get(row.id)).filter((item): item is PostView => Boolean(item));
}
