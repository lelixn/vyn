import { Prisma, type PostStatus, type ReportStatus, type Role } from "@prisma/client";
import { db } from "@/lib/db";

export async function platformStats() {
  const [users, posts, collections, likes, comments, reports, storage] = await Promise.all([
    db.user.count(),
    db.post.count({ where: { status: "PUBLISHED" } }),
    db.collection.count(),
    db.like.count(),
    db.comment.count({ where: { isDeleted: false } }),
    db.report.count({ where: { status: { in: ["PENDING", "REVIEWING"] } } }),
    db.image.aggregate({ _sum: { bytes: true } }),
  ]);
  return {
    users,
    posts,
    collections,
    likes,
    comments,
    openReports: reports,
    storageBytes: storage._sum.bytes ?? 0,
  };
}

export async function analytics(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000);
  return db.$queryRaw<Array<{ day: string; users: number; posts: number; likes: number; views: number }>>(Prisma.sql`
    WITH days AS (
      SELECT generate_series(date_trunc('day', ${since}), date_trunc('day', now()), interval '1 day') AS day
    )
    SELECT
      to_char(days.day, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM "User" u WHERE date_trunc('day', u."createdAt") = days.day)::int AS users,
      (SELECT count(*) FROM "Post" p WHERE date_trunc('day', p."createdAt") = days.day)::int AS posts,
      (SELECT count(*) FROM "Like" l WHERE date_trunc('day', l."createdAt") = days.day)::int AS likes,
      (SELECT coalesce(sum(p."viewCount"), 0) FROM "Post" p WHERE date_trunc('day', p."createdAt") = days.day)::int AS views
    FROM days ORDER BY days.day
  `);
}

export async function listUsers(q?: string, limit = 50) {
  return db.user.findMany({
    where: q
      ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { username: { contains: q, mode: "insensitive" } }] }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      email: true,
      username: true,
      name: true,
      role: true,
      isSuspended: true,
      createdAt: true,
      _count: { select: { posts: true, followers: true } },
    },
  });
}

export async function updateUserRole(id: string, input: { role?: Role; isSuspended?: boolean }) {
  return db.user.update({
    where: { id },
    data: input,
    select: { id: true, username: true, role: true, isSuspended: true },
  });
}

export async function listPosts(status?: PostStatus, limit = 50) {
  return db.post.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      creator: { select: { username: true, email: true } },
      images: { take: 1, orderBy: { position: "asc" as const } },
      category: { select: { name: true } },
    },
  });
}

export async function moderatePost(id: string, status: "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED" | "REMOVED") {
  return db.post.update({
    where: { id },
    data: {
      status,
      visibility: status === "REMOVED" ? "PRIVATE" : undefined,
      publishedAt: status === "PUBLISHED" ? new Date() : null,
    },
  });
}

export async function listReports(status?: ReportStatus, limit = 50) {
  return db.report.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      reporter: { select: { username: true } },
      post: { select: { id: true, title: true } },
      targetUser: { select: { id: true, username: true } },
    },
  });
}

export async function resolveReport(id: string, reviewerId: string, status: "REVIEWING" | "RESOLVED" | "DISMISSED") {
  return db.report.update({
    where: { id },
    data: { status, reviewedById: reviewerId, resolvedAt: status === "REVIEWING" ? null : new Date() },
  });
}

export async function listCategories() {
  return db.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { posts: true } } } });
}

export async function createCategory(input: Prisma.CategoryUncheckedCreateInput) {
  return db.category.create({ data: input });
}

export async function updateCategory(id: string, input: Prisma.CategoryUpdateInput) {
  return db.category.update({ where: { id }, data: input });
}

export async function deleteCategory(id: string) {
  const count = await db.post.count({ where: { categoryId: id } });
  if (count) throw new Error("Move or remove posts in this category first");
  await db.category.delete({ where: { id } });
}
