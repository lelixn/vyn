import { Prisma, type VisualAsset } from "@prisma/client";
import { db } from "@/lib/db";
import { screenProviderAsset } from "@/lib/content-safety";
import { getServerEnv } from "@/lib/env";
import { cached } from "@/lib/cache";
import { categoryById } from "@/lib/discovery/categories";
import { providerStatuses, providerTimeoutMs, selectProviders } from "@/lib/providers";
import { dedupeAssets, colorDistance, hexToRgb } from "@/lib/providers/normalize";
import type { ProviderAsset, ProviderStatus, VisualOrientation } from "@/lib/providers/types";
import { getPost, getRelatedPosts, NotFoundError } from "@/lib/services/post-service";
import type { VisualItem, VisualSearchParams, VisualSearchResponse } from "@/types/visual";
import { createSearchPlan, rankAssets } from "@/lib/search/relevance";
import { collectProviderResults } from "@/lib/search/provider-results";
import { logError } from "@/lib/logger";

const SOURCE_LABELS: Record<string, string> = {
  community: "FORMA community",
  wikimedia: "Wikimedia Commons",
  openverse: "Openverse",
  unsplash: "Unsplash",
  pexels: "Pexels",
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function labelFor(source: string) {
  return SOURCE_LABELS[source] ?? source;
}

function downloadLocationOf(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return null;
  const value = (metadata as Record<string, unknown>).downloadLocation;
  return typeof value === "string" ? value : null;
}

function recordMetadata(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function rowToItem(row: VisualAsset): VisualItem {
  return {
    id: row.id,
    source: row.source,
    sourceLabel: labelFor(row.source),
    title: row.title,
    description: row.description,
    thumbnailUrl: row.thumbnailUrl,
    previewUrl: row.previewUrl,
    fullUrl: row.fullUrl,
    sourceUrl: row.sourceUrl,
    creator: row.creator,
    creatorUrl: row.creatorUrl,
    license: row.license,
    licenseUrl: row.licenseUrl,
    width: row.width,
    height: row.height,
    orientation: (row.orientation as VisualOrientation | null) ?? null,
    color: row.color,
    tags: row.tags,
    attribution: row.attribution,
    downloadLocation: downloadLocationOf(row.metadata),
  };
}

function assetToItem(asset: ProviderAsset): VisualItem {
  return {
    id: asset.source === "community" ? asset.externalId : asset.externalId,
    source: asset.source,
    sourceLabel: labelFor(asset.source),
    title: asset.title,
    description: asset.description ?? null,
    thumbnailUrl: asset.thumbnailUrl,
    previewUrl: asset.previewUrl,
    fullUrl: asset.fullUrl,
    sourceUrl: asset.sourceUrl,
    creator: asset.creator ?? null,
    creatorUrl: asset.creatorUrl ?? null,
    license: asset.license ?? null,
    licenseUrl: asset.licenseUrl ?? null,
    width: asset.width ?? null,
    height: asset.height ?? null,
    orientation: asset.orientation ?? null,
    color: asset.color ?? null,
    tags: asset.tags ?? [],
    attribution: asset.attribution ?? null,
    downloadLocation: downloadLocationOf(asset.metadata),
  };
}

function rowToProviderAsset(row: VisualAsset): ProviderAsset {
  const metadata = recordMetadata(row.metadata);
  return {
    source: row.source,
    externalId: row.externalId,
    title: row.title,
    description: row.description,
    thumbnailUrl: row.thumbnailUrl,
    previewUrl: row.previewUrl,
    fullUrl: row.fullUrl,
    sourceUrl: row.sourceUrl,
    creator: row.creator,
    creatorUrl: row.creatorUrl,
    license: row.license,
    licenseUrl: row.licenseUrl,
    width: row.width,
    height: row.height,
    orientation: (row.orientation as VisualOrientation | null) ?? null,
    color: row.color,
    tags: row.tags,
    attribution: row.attribution,
    categorySlug: typeof metadata.categorySlug === "string" ? metadata.categorySlug : null,
    safetyStatus: metadata.safetyStatus === "safe" ? "safe" : "unknown",
    safetySource: typeof metadata.safetySource === "string" ? metadata.safetySource : null,
    engagement: typeof metadata.engagement === "number" ? metadata.engagement : undefined,
    metadata,
  };
}

function postToItem(post: Awaited<ReturnType<typeof getPost>>): VisualItem | null {
  const image = post.images[0];
  if (!image) return null;
  const palette = Array.isArray(image.palette) ? image.palette : [];
  const first = palette[0] as { hex?: unknown } | undefined;
  return {
    id: post.id,
    source: "community",
    sourceLabel: labelFor("community"),
    title: post.title,
    description: post.description,
    thumbnailUrl: image.thumbnailUrl,
    previewUrl: image.url,
    fullUrl: image.url,
    sourceUrl: `/post/${post.id}`,
    creator: post.creator.name ?? post.creator.username,
    creatorUrl: `/profile/${post.creator.username}`,
    license: "Published on FORMA",
    licenseUrl: null,
    width: image.width,
    height: image.height,
    orientation: image.width > image.height * 1.05 ? "landscape" : image.height > image.width * 1.05 ? "portrait" : "square",
    color: typeof first?.hex === "string" ? first.hex : null,
    tags: post.tags.map((row) => row.tag.name),
    attribution: `@${post.creator.username} on FORMA`,
    downloadLocation: null,
  };
}

function withinFilters(asset: ProviderAsset, options: VisualSearchParams) {
  if (options.orientation && asset.orientation !== options.orientation) return false;
  if (options.minWidth && (asset.width ?? 0) < options.minWidth) return false;
  if (options.minHeight && (asset.height ?? 0) < options.minHeight) return false;
  if (options.color) {
    const target = hexToRgb(options.color);
    const actual = asset.color ? hexToRgb(asset.color) : null;
    if (target && actual && colorDistance(target, actual) > 120) return false;
  }
  return true;
}

async function ingestAssets(assets: ProviderAsset[]) {
  const external = assets.filter((asset) => asset.source !== "community");
  if (!external.length) return new Map<string, VisualAsset>();

  const data: Prisma.VisualAssetCreateManyInput[] = external.map((asset) => ({
    source: asset.source,
    externalId: asset.externalId,
    title: asset.title,
    description: asset.description ?? null,
    thumbnailUrl: asset.thumbnailUrl,
    previewUrl: asset.previewUrl,
    fullUrl: asset.fullUrl,
    sourceUrl: asset.sourceUrl,
    creator: asset.creator ?? null,
    creatorUrl: asset.creatorUrl ?? null,
    license: asset.license ?? null,
    licenseUrl: asset.licenseUrl ?? null,
    width: asset.width ?? null,
    height: asset.height ?? null,
    orientation: asset.orientation ?? null,
    color: asset.color ?? null,
    tags: asset.tags ?? [],
    attribution: asset.attribution ?? null,
    metadata: {
      ...recordMetadata(asset.metadata),
      categorySlug: asset.categorySlug ?? null,
      safetyStatus: asset.safetyStatus ?? "unknown",
      safetySource: asset.safetySource ?? null,
      engagement: asset.engagement ?? null,
    } as Prisma.InputJsonValue,
    fetchedAt: new Date(),
  }));

  const fetchedAt = new Date();
  await db.$transaction(
    [...data]
      .sort((a, b) => `${a.source}:${a.externalId}`.localeCompare(`${b.source}:${b.externalId}`))
      .map(({ source, externalId, ...fields }) => db.visualAsset.upsert({
      where: { source_externalId: { source, externalId } },
      create: { source, externalId, ...fields, fetchedAt },
      update: { ...fields, fetchedAt },
      })),
  );

  const rows = await db.visualAsset.findMany({
    where: {
      OR: external.map((asset) => ({ source: asset.source, externalId: asset.externalId })),
    },
  });
  return new Map(rows.map((row) => [`${row.source}:${row.externalId}`, row]));
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Provider timed out")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function searchCached(options: VisualSearchParams, plan: ReturnType<typeof createSearchPlan>, page: number, perPage: number) {
  const conditions: Prisma.Sql[] = [Prisma.sql`1 = 1`];
  if (plan.normalizedQuery) {
    conditions.push(Prisma.sql`(
      "search_vector" @@ websearch_to_tsquery('english', ${plan.normalizedQuery})
      OR "title" ILIKE ${`%${plan.normalizedQuery}%`}
      OR "description" ILIKE ${`%${plan.normalizedQuery}%`}
    )`);
  }
  if (options.orientation) conditions.push(Prisma.sql`"orientation" = ${options.orientation}`);
  if (options.color) conditions.push(Prisma.sql`"color" = ${options.color}`);
  if (options.minWidth) conditions.push(Prisma.sql`"width" >= ${options.minWidth}`);
  if (options.minHeight) conditions.push(Prisma.sql`"height" >= ${options.minHeight}`);
  if (options.source) conditions.push(Prisma.sql`"source" = ${options.source}`);

  const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT "id" FROM "VisualAsset"
    WHERE ${Prisma.join(conditions, " AND ")}
    ORDER BY "fetchedAt" DESC, "id" DESC
    LIMIT ${perPage * 8}
    OFFSET ${(page - 1) * perPage * 8}
  `);
  if (!rows.length) return [];
  const records = await db.visualAsset.findMany({ where: { id: { in: rows.map((row) => row.id) } } });
  const byId = new Map(records.map((record) => [record.id, record]));
  const assets = rows
    .map((row) => byId.get(row.id))
    .filter((record): record is VisualAsset => Boolean(record))
    .map(rowToProviderAsset);
  return rankAssets(assets, plan, perPage).map(({ asset }) => assetToItem(asset));
}

export async function searchVisuals(options: VisualSearchParams): Promise<VisualSearchResponse> {
  const page = clamp(Math.round(options.page ?? 1), 1, 50);
  const perPage = clamp(Math.round(options.perPage ?? 24), 1, 40);
  const plan = createSearchPlan(options.q ?? "", options.category);
  const query = plan.normalizedQuery;
  const sort = options.sort ?? "trending";
  const providers = selectProviders(options.source);
  const cacheKey = JSON.stringify({
    version: "relevance-v4",
    query: plan.originalQuery,
    providerQuery: plan.providerQuery,
    page,
    perPage,
    sort,
    orientation: options.orientation,
    color: options.color,
    minWidth: options.minWidth,
    minHeight: options.minHeight,
    source: options.source,
    category: options.category,
  });

  const result = await cached<{ items: VisualItem[]; errors: Array<{ id: string; message: string }>; hasMore: boolean; cached: boolean }>(
    "visual-search",
    cacheKey,
    120_000,
    async () => {
      const errors: Array<{ id: string; message: string }> = [];
      const collect = (expandedQuery?: string) => collectProviderResults(providers.map((provider) => ({
        id: provider.id,
        search: () => withTimeout(provider.search({
          query,
          expandedQuery,
          page,
          perPage,
          sort,
          orientation: options.orientation || null,
          color: options.color || null,
          minWidth: options.minWidth ?? null,
          minHeight: options.minHeight ?? null,
          categorySlug: categoryById(options.category)?.communitySlug ?? null,
          safeSearch: true,
        }), providerTimeoutMs()),
      })));

      let collection = await collect(plan.providerQuery !== query ? plan.providerQuery : undefined);
      let collected = collection.assets;
      errors.push(...collection.errors);
      let candidates = dedupeAssets(collected).filter((asset) => withinFilters(asset, options));
      let ranked = rankAssets(candidates, plan, perPage + 1);

      // Expanded provider queries improve named-entity recall, but some
      // upstream engines treat every term as mandatory. Retry the original
      // query when expansion produced no usable ranked result.
      if (!ranked.length && plan.providerQuery !== query && query) {
        collection = await collect();
        collected = [...collected, ...collection.assets];
        errors.push(...collection.errors);
        candidates = dedupeAssets(collected).filter((asset) => withinFilters(asset, options));
        ranked = rankAssets(candidates, plan, perPage + 1);
      }

      const filtered = ranked.slice(0, perPage).map(({ asset }) => asset);
      let ingested = new Map<string, VisualAsset>();
      try {
        ingested = await ingestAssets(filtered);
      } catch (error) {
        // A cache write must never turn a healthy provider response into a
        // failed search. The next request can retry durable ingestion.
        logError("visual-asset-ingest", error);
      }

      const items = filtered.map((asset) => {
        if (asset.source === "community") return assetToItem(asset);
        const row = ingested.get(`${asset.source}:${asset.externalId}`);
        return row ? rowToItem(row) : assetToItem(asset);
      });

      const hasMore = ranked.length > perPage;
      return { items, errors, hasMore, cached: false };
    },
  );

  let items = result.items;
  let cachedFallback = result.cached;
  if (!items.length) {
    items = await searchCached(options, plan, page, perPage);
    cachedFallback = items.length > 0;
  }

  return {
    items,
    page,
    perPage,
    hasMore: result.hasMore,
    nextPage: result.hasMore ? page + 1 : null,
    providers: providerStatuses(),
    providerErrors: Array.from(new Map(result.errors.map((error) => [error.id, error])).values()),
    cached: cachedFallback,
  };
}

export async function getVisualItem(id: string): Promise<VisualItem> {
  const row = await db.visualAsset.findUnique({ where: { id } });
  if (row) {
    const safe = screenProviderAsset(rowToProviderAsset(row));
    if (!safe) throw new NotFoundError("Visual not found");
    return rowToItem(row);
  }
  const post = await getPost(id, null);
  const item = postToItem(post);
  if (!item) throw new NotFoundError("Visual not found");
  return item;
}

export async function getRelatedVisuals(id: string, limit = 12): Promise<VisualItem[]> {
  const row = await db.visualAsset.findUnique({ where: { id } });
  if (row) {
    const tags = row.tags.slice(0, 5);
    const related = await db.visualAsset.findMany({
      where: {
        id: { not: row.id },
        OR: [
          ...(tags.length ? [{ tags: { hasSome: tags } }] : []),
          ...(row.color ? [{ color: row.color }] : []),
          { source: row.source },
        ],
      },
      orderBy: [{ fetchedAt: "desc" }],
      take: limit,
    });
    return related
      .map(rowToProviderAsset)
      .map((asset) => screenProviderAsset(asset))
      .filter((asset): asset is ProviderAsset => Boolean(asset))
      .map(assetToItem)
      .slice(0, limit);
  }

  try {
    const posts = await getRelatedPosts(id, null, limit);
    return posts.map(postToItem).filter((item): item is VisualItem => Boolean(item));
  } catch {
    return [];
  }
}

export async function trackVisualDownload(id: string) {
  const row = await db.visualAsset.findUnique({ where: { id } });
  if (!row) return { tracked: false };
  const location = downloadLocationOf(row.metadata);
  if (row.source !== "unsplash" || !location) return { tracked: false };

  const key = getServerEnv().UNSPLASH_ACCESS_KEY;
  if (!key) return { tracked: false };
  try {
    const url = new URL(location);
    url.searchParams.set("client_id", key);
    await fetch(url, {
      headers: { "User-Agent": "FORMA/1.0 (visual discovery)" },
      cache: "no-store",
    });
    return { tracked: true };
  } catch {
    return { tracked: false };
  }
}

export async function searchSuggestions(query: string) {
  const trimmed = query.trim().slice(0, 60);
  if (!trimmed) {
    const tags = await db.tag.findMany({
      orderBy: { posts: { _count: "desc" } },
      take: 10,
      select: { name: true },
    });
    return tags.map((tag) => tag.name);
  }

  const [tags, categories] = await Promise.all([
    db.tag.findMany({
      where: { name: { contains: trimmed, mode: "insensitive" } },
      orderBy: { posts: { _count: "desc" } },
      take: 8,
      select: { name: true },
    }),
    db.category.findMany({
      where: { name: { contains: trimmed, mode: "insensitive" }, isActive: true },
      take: 4,
      select: { name: true },
    }),
  ]);
  return Array.from(new Set([...categories.map((category) => category.name), ...tags.map((tag) => tag.name)]));
}

export function visualCapabilities() {
  const env = getServerEnv();
  return {
    providers: providerStatuses() as ProviderStatus[],
    imageGeneration: Boolean(env.OPENAI_API_KEY),
    imageGenerationModel: env.OPENAI_API_KEY ? env.OPENAI_IMAGE_MODEL : null,
    compositionAssistant: true,
  };
}
