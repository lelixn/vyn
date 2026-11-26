import { db } from "@/lib/db";

export interface RecommendationProvider {
  name: string;
  recommend(userId: string, limit: number, offset?: number): Promise<string[]>;
}

export interface CandidatePost {
  id: string;
  creatorId: string;
  categoryId: string;
  tagIds: string[];
  createdAt: Date;
}

function addAffinity(map: Map<string, number>, keys: string[], weight: number) {
  for (const key of keys) map.set(key, (map.get(key) ?? 0) + weight);
}

/**
 * Transparent, explainable scoring. A future AI ranker can replace this
 * implementation by exporting another RecommendationProvider.
 */
export const transparentProvider: RecommendationProvider = {
  name: "transparent-weighted-v1",
  async recommend(userId, limit, offset = 0) {
    const [user, candidates, saved, liked, recentComments] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          following: { select: { followingId: true } },
          interests: { select: { categoryId: true, weight: true } },
        },
      }),
      db.post.findMany({
        where: { status: "PUBLISHED", visibility: "PUBLIC", creatorId: { not: userId } },
        select: {
          id: true,
          creatorId: true,
          categoryId: true,
          createdAt: true,
          tags: { select: { tagId: true } },
        },
        orderBy: { publishedAt: "desc" },
        take: 600,
      }),
      db.collectionItem.findMany({
        where: { addedById: userId, kind: "IMAGE", post: { status: "PUBLISHED" } },
        select: { post: { select: { categoryId: true, tags: { select: { tagId: true } } } } },
        take: 200,
      }),
      db.like.findMany({
        where: { userId },
        select: { post: { select: { categoryId: true, tags: { select: { tagId: true } } } } },
        take: 200,
      }),
      db.comment.findMany({
        where: { userId, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
        select: { post: { select: { categoryId: true, tags: { select: { tagId: true } } } } },
        take: 100,
      }),
    ]);

    if (!user) return [];

    const followed = new Set(user.following.map((row) => row.followingId));
    const categoryAffinity = new Map<string, number>();
    const tagAffinity = new Map<string, number>();

    for (const interest of user.interests) {
      categoryAffinity.set(interest.categoryId, (categoryAffinity.get(interest.categoryId) ?? 0) + interest.weight * 0.20);
    }
    for (const row of saved) {
      if (!row.post) continue;
      addAffinity(categoryAffinity, [row.post.categoryId], 0.30 / Math.max(1, saved.length) * 5);
      addAffinity(tagAffinity, row.post.tags.map((tag) => tag.tagId), 0.30 / Math.max(1, saved.length));
    }
    for (const row of liked) {
      if (!row.post) continue;
      addAffinity(categoryAffinity, [row.post.categoryId], 0.20 / Math.max(1, liked.length) * 5);
      addAffinity(tagAffinity, row.post.tags.map((tag) => tag.tagId), 0.20 / Math.max(1, liked.length));
    }
    for (const row of recentComments) {
      if (!row.post) continue;
      addAffinity(categoryAffinity, [row.post.categoryId], 0.20 / Math.max(1, recentComments.length) * 3);
      addAffinity(tagAffinity, row.post.tags.map((tag) => tag.tagId), 0.20 / Math.max(1, recentComments.length));
    }

    const now = Date.now();
    const scored = candidates.map((candidate) => {
      const tagIds = candidate.tags.map((tag) => tag.tagId);
      const tagScore = tagIds.reduce((sum, tagId) => sum + (tagAffinity.get(tagId) ?? 0), 0);
      const recencyDays = Math.max(0, (now - candidate.createdAt.getTime()) / 86_400_000);
      return {
        id: candidate.id,
        score:
          1 +
          (categoryAffinity.get(candidate.categoryId) ?? 0) +
          (followed.has(candidate.creatorId) ? 0.20 : 0) +
          tagScore +
          Math.max(0, 0.10 - recencyDays * 0.001),
        createdAt: candidate.createdAt,
      };
    });

    scored.sort((a, b) => b.score - a.score || b.createdAt.getTime() - a.createdAt.getTime());
    return scored.slice(offset, offset + limit).map((item) => item.id);
  },
};

let activeProvider: RecommendationProvider = transparentProvider;

export function setRecommendationProvider(provider: RecommendationProvider) {
  activeProvider = provider;
}

export function getTransparentRecommendations(userId: string, limit: number, offset = 0) {
  return activeProvider.recommend(userId, limit, offset);
}
