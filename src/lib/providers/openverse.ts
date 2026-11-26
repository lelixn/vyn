import { getServerEnv } from "@/lib/env";
import { cacheGet, cacheSet } from "@/lib/cache";
import { cleanText, normalizeAsset, providerFetch } from "./normalize";
import type { ProviderAdapter, ProviderAsset, ProviderSearchInput } from "./types";

interface OpenverseResult {
  id?: string;
  title?: string;
  creator?: string;
  creator_url?: string;
  url?: string;
  thumbnail?: string;
  foreign_landing_url?: string;
  license?: string;
  license_url?: string;
  width?: number;
  height?: number;
  source?: string;
  tags?: Array<{ name?: string }>;
  description?: string;
}

interface OpenverseResponse {
  results?: OpenverseResult[];
}

export function mapOpenverseResponse(payload: OpenverseResponse, query: string): ProviderAsset[] {
  return (payload.results ?? []).flatMap((result) => {
    if (!result.id || !result.url || !result.foreign_landing_url) return [];
    const thumbnail = result.thumbnail || result.url;
    const license = cleanText(result.license, 40);
    const asset = normalizeAsset({
      source: "openverse",
      externalId: result.id,
      title: cleanText(result.title, 180) || query || "Openverse image",
      description: result.description,
      thumbnailUrl: thumbnail,
      previewUrl: result.url,
      fullUrl: result.url,
      sourceUrl: result.foreign_landing_url,
      creator: result.creator,
      creatorUrl: result.creator_url,
      license: license ? license.toUpperCase() : "Creative Commons",
      licenseUrl: result.license_url,
      width: result.width,
      height: result.height,
      tags: (result.tags ?? []).map((tag) => tag.name ?? "").filter(Boolean),
      attribution: [result.creator, license ? license.toUpperCase() : "Creative Commons", result.source].filter(Boolean).join(" · "),
      safetyStatus: "safe",
      safetySource: "Openverse mature=false",
      metadata: { query, upstreamSource: result.source ?? null, mature: false },
    });
    return asset ? [asset] : [];
  });
}

async function accessToken(): Promise<string | null> {
  const env = getServerEnv();
  if (!env.OPENVERSE_CLIENT_ID || !env.OPENVERSE_CLIENT_SECRET) return null;
  const cached = cacheGet<string>("openverse-token", "token");
  if (cached) return cached;

  const body = new URLSearchParams({
    client_id: env.OPENVERSE_CLIENT_ID,
    client_secret: env.OPENVERSE_CLIENT_SECRET,
    grant_type: "client_credentials",
  });
  const payload = await providerFetch("https://api.openverse.org/v1/auth_tokens/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  }, 6000) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) return null;
  cacheSet("openverse-token", "token", payload.access_token, Math.max(60, (payload.expires_in ?? 3600) - 120) * 1000);
  return payload.access_token;
}

export const openverseProvider: ProviderAdapter = {
  id: "openverse",
  label: "Openverse",
  homepage: "https://openverse.org",
  attribution: "CC-licensed and public-domain images aggregated by Openverse. Each result links to its original source and licence.",
  requiresKey: false,
  isConfigured: () => true,
  async search(input: ProviderSearchInput) {
    const params = new URLSearchParams({
      q: input.expandedQuery ?? input.query,
      page: String(Math.max(1, input.page)),
      page_size: String(Math.min(40, Math.max(1, input.perPage))),
      mature: "false",
      extension: "jpg,png,webp",
      filter_dead: "true",
    });
    if (input.orientation) params.set("orientation", input.orientation);

    const token = await accessToken().catch(() => null);
    const payload = await providerFetch(`https://api.openverse.org/v1/images/?${params}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }) as OpenverseResponse;
    return mapOpenverseResponse(payload, input.query);
  },
};
