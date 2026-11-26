import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { attachViewerFlagsPublic } from "./post-service";

export async function searchPosts(q: string, viewerId: string | null, limit = 24) {
  const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT p.id FROM "Post" p
    WHERE p."status" = 'PUBLISHED' AND p."visibility" = 'PUBLIC'
      AND (
        p."search_vector" @@ websearch_to_tsquery('english', ${q})
        OR p."title" ILIKE ${`%${q}%`}
        OR EXISTS (
          SELECT 1 FROM "PostTag" pt JOIN "Tag" t ON t.id = pt."tagId"
          WHERE pt."postId" = p.id AND t.name ILIKE ${`%${q}%`}
        )
      )
    ORDER BY
      CASE WHEN p."title" ILIKE ${`%${q}%`} THEN 2 ELSE 0 END
      + CASE WHEN p."search_vector" @@ websearch_to_tsquery('english', ${q}) THEN 1 ELSE 0 END DESC,
      p."likeCount" DESC, p."createdAt" DESC
    LIMIT ${limit}
  `);
  return attachViewerFlagsPublic(rows.map((row) => row.id), viewerId);
}

export async function searchCreators(q: string, limit = 12) {
  return db.user.findMany({
    where: {
      isSuspended: false,
      OR: [
        { username: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { bio: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      username: true,
      name: true,
      image: true,
      bio: true,
      _count: { select: { followers: true, posts: true } },
    },
    orderBy: { followers: { _count: "desc" } },
    take: limit,
  });
}

export async function searchCollections(q: string, viewerId: string | null, limit = 12) {
  return db.collection.findMany({
    where: {
      visibility: "PUBLIC",
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
      ...(viewerId ? {} : {}),
    },
    select: {
      id: true,
      title: true,
      description: true,
      coverImage: true,
      shareToken: true,
      owner: { select: { username: true, name: true, image: true } },
      _count: { select: { items: true } },
    },
    take: limit,
  });
}

export async function popularTags(limit = 20) {
  return db.tag.findMany({ orderBy: { usageCount: "desc" }, take: limit });
}

export async function activeCategories() {
  return db.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { posts: { where: { status: "PUBLISHED", visibility: "PUBLIC" } } } } },
  });
}
