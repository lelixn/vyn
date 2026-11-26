import { getServerEnv } from "@/lib/env";
import { cleanText, nearestProviderColor, normalizeAsset, providerFetch } from "./normalize";
import type { ProviderAdapter, ProviderAsset, ProviderSearchInput } from "./types";

interface UnsplashPhoto {
  id?: string;
  description?: string | null;
  alt_description?: string | null;
  width?: number;
  height?: number;
  color?: string;
  urls?: { raw?: string; full?: string; regular?: string; small?: string; thumb?: string };
  links?: { html?: string; download_location?: string };
  user?: { name?: string; username?: string; links?: { html?: string } };
  tags?: Array<{ title?: string }>;
}

interface UnsplashResponse { results?: UnsplashPhoto[] }

const UNSPLASH_COLORS = ["black_and_white", "black", "white", "yellow", "orange", "red", "purple", "magenta", "green", "teal", "blue"];

export function mapUnsplashResponse(payload: UnsplashResponse, query: string): ProviderAsset[] {
  return (payload.results ?? []).flatMap((photo) => {
    if (!photo.id || !photo.urls?.small || !photo.urls?.regular) return [];
    const asset = normalizeAsset({
      source: "unsplash",
      externalId: photo.id,
      title: cleanText(photo.description ?? photo.alt_description, 180) || query || "Unsplash photograph",
      description: photo.alt_description,
      thumbnailUrl: photo.urls.small,
      previewUrl: photo.urls.regular,
      fullUrl: photo.urls.full ?? photo.urls.raw ?? photo.urls.regular,
      sourceUrl: photo.links?.html ?? `https://unsplash.com/photos/${photo.id}`,
      creator: photo.user?.name ?? photo.user?.username,
      creatorUrl: photo.user?.links?.html,
      license: "Unsplash License",
      licenseUrl: "https://unsplash.com/license",
      width: photo.width,
      height: photo.height,
      color: photo.color,
      tags: (photo.tags ?? []).map((tag) => tag.title ?? "").filter(Boolean),
      attribution: photo.user?.name ? `Photo by ${photo.user.name} on Unsplash` : "Unsplash",
      safetyStatus: "safe",
      safetySource: "Unsplash content_filter=high",
      metadata: { query, downloadLocation: photo.links?.download_location ?? null, contentFilter: "high" },
    });
    return asset ? [asset] : [];
  });
}

export const unsplashProvider: ProviderAdapter = {
  id: "unsplash",
  label: "Unsplash",
  homepage: "https://unsplash.com",
  attribution: "Photography from Unsplash under the Unsplash License. Photographer credit is shown on every result.",
  requiresKey: true,
  isConfigured: () => Boolean(getServerEnv().UNSPLASH_ACCESS_KEY),
  async search(input: ProviderSearchInput) {
    const key = getServerEnv().UNSPLASH_ACCESS_KEY;
    if (!key) return [];
    const perPage = Math.min(30, Math.max(1, input.perPage));
    const params = new URLSearchParams({
      page: String(Math.max(1, input.page)),
      per_page: String(perPage),
      content_filter: "high",
    });
    let endpoint = "https://api.unsplash.com/search/photos";
    if (input.query) {
      params.set("query", input.expandedQuery ?? input.query);
      if (input.orientation) params.set("orientation", input.orientation === "square" ? "squarish" : input.orientation);
      if (input.color) {
        const color = nearestProviderColor(input.color, UNSPLASH_COLORS);
        if (color) params.set("color", color);
      }
    } else {
      endpoint = "https://api.unsplash.com/photos";
      params.set("order_by", "popular");
    }
    const payload = await providerFetch(`${endpoint}?${params}`, {
      headers: { Authorization: `Client-ID ${key}` },
    }) as UnsplashResponse;
    return mapUnsplashResponse(payload, input.query);
  },
};
