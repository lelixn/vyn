import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicAppUrl } from "@/lib/env";
import { orientationOf } from "./normalize";
import type { ProviderAdapter, ProviderAsset, ProviderSearchInput } from "./types";

interface CommunityRow {
  id: string;
  title: string;
  description: string | null;
  likeCount: number;
  saveCount: number;
  createdAt: Date;
  category: { slug: string; name: string };
  creator: { username: string; name: string | null };
  images: Array<{
    url: string;
    thumbnailUrl: string;
    width: number;
    height: number;
    altText: string | null;
    palette: unknown;
  }>;
  tags: Array<{ tag: { name: string } }>;
}

function paletteColor(value: unknown): string | null {
  if (!Array.isArray(value) || !value.length) return null;
  const first = value[0] as { hex?: unknown } | undefined;
  return typeof first?.hex === "string" ? first.hex : null;
}

export function mapCommunityRows(rows: CommunityRow[]): ProviderAsset[] {
  return rows.flatMap((row) => {
    const image = row.images[0];
    if (!image) return [];
    return [{
      source: "community",
      externalId: row.id,
      title: row.title,
      description: row.description,
      thumbnailUrl: image.thumbnailUrl,
      previewUrl: image.url,
      fullUrl: image.url,
      sourceUrl: `${publicAppUrl}/post/${row.id}`,
      creator: row.creator.name ?? row.creator.username,
      creatorUrl: `${publicAppUrl}/profile/${row.creator.username}`,
      license: "Published on FORMA",
      licenseUrl: null,
      width: image.width,
      height: image.height,
      orientation: orientationOf(image.width, image.height),
      color: paletteColor(image.palette),
      tags: row.tags.map((tag) => tag.tag.name).slice(0, 10),
      attribution: `@${row.creator.username} on FORMA`,
      categorySlug: row.category.slug,
      safetyStatus: "safe",
      safetySource: "FORMA moderation queue",
      engagement: row.likeCount + row.saveCount * 2,
      metadata: { postId: row.id, category: row.category.name, categorySlug: row.category.slug },
    }];
  });
}

export const communityProvider: ProviderAdapter = {
  id: "community",
  label: "FORMA community",
  homepage: "/explore",
  attribution: "Original references published by the FORMA community.",
  requiresKey: false,
  isConfigured: () => true,
  async search(input: ProviderSearchInput) {
    const where: Prisma.PostWhereInput = {
      status: "PUBLISHED",
      visibility: "PUBLIC",
      images: { some: {} },
    };
    if (input.categorySlug) where.category = { slug: input.categorySlug };
    if (input.query) {
      where.OR = [
        { title: { contains: input.query, mode: "insensitive" } },
        { description: { contains: input.query, mode: "insensitive" } },
        { tags: { some: { tag: { name: { contains: input.query, mode: "insensitive" } } } } },
      ];
    }
    if ((input.minWidth ?? 0) > 0) where.images = { some: { width: { gte: input.minWidth! } } };

    const rows = await db.post.findMany({
      where,
      orderBy: input.sort === "latest"
        ? [{ createdAt: "desc" }]
        : [{ likeCount: "desc" }, { saveCount: "desc" }, { createdAt: "desc" }],
      skip: Math.max(0, (input.page - 1) * input.perPage),
      take: input.perPage,
      select: {
        id: true,
        title: true,
        description: true,
        likeCount: true,
        saveCount: true,
        createdAt: true,
        category: { select: { slug: true, name: true } },
        creator: { select: { username: true, name: true } },
        images: {
          orderBy: { position: "asc" },
          take: 1,
          select: { url: true, thumbnailUrl: true, width: true, height: true, altText: true, palette: true },
        },
        tags: { select: { tag: { select: { name: true } } } },
      },
    });

    let assets = mapCommunityRows(rows);
    if (input.orientation) {
      assets = assets.filter((asset) => asset.orientation === input.orientation);
    }
    if ((input.minHeight ?? 0) > 0) {
      assets = assets.filter((asset) => (asset.height ?? 0) >= input.minHeight!);
    }
    return assets;
  },
};
