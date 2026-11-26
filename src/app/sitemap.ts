import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const [posts, creators, collections, categories] = await Promise.all([
    db.post.findMany({ where: { status: "PUBLISHED", visibility: "PUBLIC" }, select: { id: true, updatedAt: true }, take: 1000 }),
    db.user.findMany({ where: { isSuspended: false }, select: { username: true, updatedAt: true }, take: 1000 }),
    db.collection.findMany({ where: { visibility: "PUBLIC" }, select: { id: true, updatedAt: true }, take: 1000 }),
    db.category.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
  ]);

  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/explore`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/collections`, changeFrequency: "daily", priority: 0.7 },
    ...categories.map((item) => ({ url: `${base}/explore?category=${item.slug}`, changeFrequency: "daily" as const, priority: 0.6, lastModified: item.updatedAt })),
    ...posts.map((item) => ({ url: `${base}/post/${item.id}`, changeFrequency: "weekly" as const, priority: 0.8, lastModified: item.updatedAt })),
    ...creators.map((item) => ({ url: `${base}/profile/${item.username}`, changeFrequency: "weekly" as const, priority: 0.5, lastModified: item.updatedAt })),
    ...collections.map((item) => ({ url: `${base}/collections/${item.id}`, changeFrequency: "weekly" as const, priority: 0.5, lastModified: item.updatedAt })),
  ];
}
