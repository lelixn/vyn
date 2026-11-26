import { getServerEnv } from "@/lib/env";
import { cleanText, nearestProviderColor, normalizeAsset, providerFetch } from "./normalize";
import type { ProviderAdapter, ProviderAsset, ProviderSearchInput } from "./types";

interface PexelsPhoto {
  id?: number;
  width?: number;
  height?: number;
  url?: string;
  photographer?: string;
  photographer_url?: string;
  avg_color?: string;
  alt?: string;
  src?: { original?: string; large2x?: string; large?: string; medium?: string; small?: string; tiny?: string };
}

interface PexelsResponse { photos?: PexelsPhoto[] }

const PEXELS_COLORS = ["red", "orange", "yellow", "green", "turquoise", "blue", "violet", "pink", "brown", "black", "gray", "white"];

export function mapPexelsResponse(payload: PexelsResponse, query: string): ProviderAsset[] {
  return (payload.photos ?? []).flatMap((photo) => {
    if (!photo.id || !photo.src?.medium || !photo.src?.large) return [];
    const asset = normalizeAsset({
      source: "pexels",
      externalId: String(photo.id),
      title: cleanText(photo.alt, 180) || query || "Pexels photograph",
      description: photo.alt,
      thumbnailUrl: photo.src.medium,
      previewUrl: photo.src.large,
      fullUrl: photo.src.original ?? photo.src.large2x ?? photo.src.large,
      sourceUrl: photo.url ?? `https://www.pexels.com/photo/${photo.id}/`,
      creator: photo.photographer,
      creatorUrl: photo.photographer_url,
      license: "Pexels License",
      licenseUrl: "https://www.pexels.com/license/",
      width: photo.width,
      height: photo.height,
      color: photo.avg_color,
      tags: [],
      attribution: photo.photographer ? `Photo by ${photo.photographer} on Pexels` : "Pexels",
      safetyStatus: "safe",
      safetySource: "Pexels API",
      metadata: { query, providerSafety: "pexels-api" },
    });
    return asset ? [asset] : [];
  });
}

export const pexelsProvider: ProviderAdapter = {
  id: "pexels",
  label: "Pexels",
  homepage: "https://www.pexels.com",
  attribution: "Free stock photography from Pexels under the Pexels License. Photographer credit is shown on every result.",
  requiresKey: true,
  isConfigured: () => Boolean(getServerEnv().PEXELS_API_KEY),
  async search(input: ProviderSearchInput) {
    const key = getServerEnv().PEXELS_API_KEY;
    if (!key) return [];
    const perPage = Math.min(40, Math.max(1, input.perPage));
    const params = new URLSearchParams({
      page: String(Math.max(1, input.page)),
      per_page: String(perPage),
    });
    let endpoint = "https://api.pexels.com/v1/search";
    if (input.query) {
      params.set("query", input.expandedQuery ?? input.query);
      if (input.orientation) params.set("orientation", input.orientation);
      if (input.color) {
        const color = nearestProviderColor(input.color, PEXELS_COLORS);
        if (color) params.set("color", color);
      }
      if ((input.minWidth ?? 0) >= 1920 || (input.minHeight ?? 0) >= 1080) params.set("size", "large");
    } else {
      endpoint = "https://api.pexels.com/v1/curated";
    }
    const payload = await providerFetch(`${endpoint}?${params}`, {
      headers: { Authorization: key },
    }) as PexelsResponse;
    return mapPexelsResponse(payload, input.query);
  },
};
