import { db } from "@/lib/db";
import { notify } from "./notification-service";
import { ForbiddenError, NotFoundError } from "./post-service";

export async function toggleLike(userId: string, postId: string, method: "POST" | "DELETE") {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, title: true } });
  if (!post) throw new NotFoundError("Post not found");

  if (method === "DELETE") {
    await db.like.deleteMany({ where: { userId, postId } });
    return { liked: false };
  }

  await db.like.upsert({
    where: { userId_postId: { userId, postId } },
    create: { userId, postId },
    update: {},
  });
  await notify({ userId: post.creatorId, actorId: userId, type: "LIKE", postId, data: { title: post.title } });
  return { liked: true };
}

export async function ensureDefaultCollection(userId: string) {
  const existing = await db.collection.findFirst({ where: { ownerId: userId, isDefault: true }, select: { id: true } });
  if (existing) return existing.id;
  const created = await db.collection.create({
    data: {
      ownerId: userId,
      title: "Saves",
      description: "Everything you want to come back to.",
      visibility: "PRIVATE",
      isDefault: true,
    },
    select: { id: true },
  });
  return created.id;
}

export async function toggleSave(userId: string, postId: string, collectionId: string | undefined, method: "POST" | "DELETE") {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, title: true } });
  if (!post) throw new NotFoundError("Post not found");
  const targetId = collectionId ?? (await ensureDefaultCollection(userId));

  const collection = await db.collection.findUnique({ where: { id: targetId }, select: { ownerId: true, title: true } });
  if (!collection || collection.ownerId !== userId) throw new ForbiddenError("You cannot save to that collection");

  if (method === "DELETE") {
    await db.collectionItem.deleteMany({ where: { collectionId: targetId, postId, kind: "IMAGE" } });
    return { saved: false, collectionId: targetId };
  }

  const existing = await db.collectionItem.findUnique({
    where: { collectionId_postId: { collectionId: targetId, postId } },
    select: { id: true },
  });
  if (!existing) {
    const nextPosition = await db.collectionItem.count({ where: { collectionId: targetId } });
    await db.collectionItem.create({
      data: { collectionId: targetId, postId, addedById: userId, kind: "IMAGE", position: nextPosition },
    });
    await notify({
      userId: post.creatorId,
      actorId: userId,
      type: "SAVE",
      postId,
      collectionId: targetId,
      data: { title: post.title, collection: collection.title },
    });
  }
  return { saved: true, collectionId: targetId };
}

export async function listComments(postId: string, viewerId: string | null, limit = 50) {
  return db.comment.findMany({
    where: { postId, isDeleted: false },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: {
      user: { select: { id: true, username: true, name: true, image: true } },
      replies: {
        where: { isDeleted: false },
        orderBy: { createdAt: "asc" },
        include: { user: { select: { id: true, username: true, name: true, image: true } } },
      },
    },
  });
}

export async function addComment(userId: string, postId: string, body: string, parentId?: string) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { creatorId: true, title: true } });
  if (!post) throw new NotFoundError("Post not found");
  const comment = await db.comment.create({ data: { userId, postId, body, parentId } });
  await notify({
    userId: post.creatorId,
    actorId: userId,
    type: "COMMENT",
    postId,
    commentId: comment.id,
    data: { title: post.title, preview: body.slice(0, 120) },
  });
  return comment;
}

export async function deleteComment(userId: string, commentId: string) {
  const comment = await db.comment.findUnique({ where: { id: commentId }, select: { userId: true } });
  if (!comment) throw new NotFoundError("Comment not found");
  if (comment.userId !== userId) throw new ForbiddenError("You cannot delete this comment");
  await db.comment.update({ where: { id: commentId }, data: { isDeleted: true, body: "[deleted]" } });
}

export async function toggleFollow(userId: string, targetId: string, method: "POST" | "DELETE") {
  if (userId === targetId) throw new Error("You cannot follow yourself");
  const target = await db.user.findUnique({ where: { id: targetId }, select: { id: true, username: true } });
  if (!target) throw new NotFoundError("Creator not found");

  if (method === "DELETE") {
    await db.follow.deleteMany({ where: { followerId: userId, followingId: targetId } });
    return { following: false };
  }
  await db.follow.upsert({
    where: { followerId_followingId: { followerId: userId, followingId: targetId } },
    create: { followerId: userId, followingId: targetId },
    update: {},
  });
  await notify({ userId: targetId, actorId: userId, type: "FOLLOW", data: { username: target.username } });
  return { following: true };
}

export async function toggleBlock(userId: string, targetId: string, method: "POST" | "DELETE") {
  if (method === "DELETE") {
    await db.block.deleteMany({ where: { blockerId: userId, blockedId: targetId } });
    return { blocked: false };
  }
  await db.block.upsert({
    where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
    create: { blockerId: userId, blockedId: targetId },
    update: {},
  });
  await db.follow.deleteMany({ where: { OR: [{ followerId: userId, followingId: targetId }, { followerId: targetId, followingId: userId }] } });
  return { blocked: true };
}

export async function createReport(userId: string, input: { postId?: string; userId?: string; reason: string; details?: string }) {
  if ((input.userId ?? "") === userId) throw new Error("You cannot report yourself");
  return db.report.create({
    data: {
      reporterId: userId,
      postId: input.postId,
      userId: input.userId,
      reason: input.reason as never,
      details: input.details,
    },
  });
}
