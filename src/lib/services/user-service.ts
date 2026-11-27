import { db } from "@/lib/db";
import { attachViewerFlagsPublic } from "./post-service";
import { ForbiddenError, NotFoundError } from "./post-service";

export async function getProfile(username: string, viewerId: string | null) {
  const user = await db.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      coverImage: true,
      location: true,
      website: true,
      showLikes: true,
      createdAt: true,
      isSuspended: true,
      _count: {
        select: {
          posts: { where: { status: "PUBLISHED" } },
          followers: true,
          following: true,
          collections: { where: { visibility: "PUBLIC" } },
        },
      },
    },
  });
  if (!user || (user.isSuspended && user.id !== viewerId)) throw new NotFoundError("Creator not found");
  const following = viewerId
    ? Boolean(await db.follow.findUnique({ where: { followerId_followingId: { followerId: viewerId, followingId: user.id } } }))
    : false;
  const blocked = viewerId
    ? Boolean(await db.block.findUnique({ where: { blockerId_blockedId: { blockerId: viewerId, blockedId: user.id } } }))
    : false;
  return { ...user, following, blocked, isOwner: viewerId === user.id };
}

export async function getAccountProfile(userId: string) {
  return db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      coverImage: true,
      location: true,
      website: true,
      showLikes: true,
      emailVerified: true,
      role: true,
      createdAt: true,
      interests: { select: { categoryId: true, weight: true } },
    },
  });
}

export async function updateProfile(userId: string, data: {
  name?: string;
  username?: string;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  image?: string | null;
  coverImage?: string | null;
  showLikes?: boolean;
  interests?: string[];
}) {
  const { interests, ...profile } = data;
  if (profile.username) {
    const taken = await db.user.findUnique({ where: { username: profile.username }, select: { id: true } });
    if (taken && taken.id !== userId) throw new ForbiddenError("That username is already taken");
  }
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: profile });
    if (interests) {
      await tx.userInterest.deleteMany({ where: { userId } });
      await tx.userInterest.createMany({ data: interests.map((categoryId) => ({ userId, categoryId, weight: 1.5 })) });
    }
  });
  return getAccountProfile(userId);
}

export async function likedPosts(username: string, viewerId: string | null, limit = 48) {
  const user = await db.user.findUnique({ where: { username }, select: { id: true, showLikes: true } });
  if (!user) throw new NotFoundError("Creator not found");
  if (!user.showLikes && user.id !== viewerId) return [];
  const likes = await db.like.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { postId: true },
  });
  return attachViewerFlagsPublic(likes.map((like) => like.postId), viewerId);
}

export async function creatorPosts(userId: string, viewerId: string | null, limit = 48) {
  const posts = await db.post.findMany({
    where: { creatorId: userId, status: "PUBLISHED", visibility: { not: "PRIVATE" } },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: { id: true },
  });
  return attachViewerFlagsPublic(posts.map((post) => post.id), viewerId);
}
