import { cleanText, normalizeAsset, providerFetch } from "./normalize";
import type { ProviderAdapter, ProviderAsset, ProviderSearchInput } from "./types";

interface WikimediaImageInfo {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  width?: number;
  height?: number;
  mime?: string;
  extmetadata?: Record<string, { value?: unknown }>;
}

interface WikimediaPage {
  pageid?: number;
  title?: string;
  imageinfo?: WikimediaImageInfo[];
}

interface WikimediaResponse {
  query?: { pages?: WikimediaPage[] };
}

const SUPPORTED = new Set(["image/jpeg", "image/png", "image/webp"]);

function meta(info: WikimediaImageInfo, key: string) {
  return cleanText(info.extmetadata?.[key]?.value, 500);
}

export function mapWikimediaResponse(payload: WikimediaResponse, query: string): ProviderAsset[] {
  const pages = payload.query?.pages ?? [];
  return pages.flatMap((page) => {
    const info = page.imageinfo?.[0];
    if (!info?.url || !info.thumburl || !page.pageid) return [];
    if (info.mime && !SUPPORTED.has(info.mime)) return [];
    const rawTitle = cleanText(page.title, 200).replace(/^File:/i, "");
    const title = rawTitle.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]+/g, " ");
    const categories = meta(info, "Categories");
    const artist = meta(info, "Artist");
    const license = meta(info, "LicenseShortName") || "Wikimedia Commons";
    const licenseUrl = meta(info, "LicenseUrl");
    const asset = normalizeAsset({
      source: "wikimedia",
      externalId: String(page.pageid),
      title: title || query || "Wikimedia Commons image",
      description: meta(info, "ImageDescription"),
      thumbnailUrl: info.thumburl,
      previewUrl: info.thumburl,
      fullUrl: info.url,
      sourceUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title ?? "")}`,
      creator: artist || null,
      creatorUrl: null,
      license,
      licenseUrl: licenseUrl || null,
      width: info.width,
      height: info.height,
      tags: categories ? categories.split("|").map((tag) => tag.replace(/^Category:/i, "")).slice(0, 10) : [],
      attribution: artist ? `${artist} · ${license}` : `Wikimedia Commons · ${license}`,
      safetyStatus: "safe",
      safetySource: "Wikimedia metadata screen",
      metadata: { query, categories },
    });
    return asset ? [asset] : [];
  });
}

export const wikimediaProvider: ProviderAdapter = {
  id: "wikimedia",
  label: "Wikimedia Commons",
  homepage: "https://commons.wikimedia.org",
  attribution: "Openly licensed media from Wikimedia Commons. Attribution and licence are shown on every result.",
  requiresKey: false,
  isConfigured: () => true,
  async search(input: ProviderSearchInput) {
    const perPage = Math.min(40, Math.max(1, input.perPage));
    const query = input.expandedQuery ?? input.query;
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: `${query || "featured picture"} filetype:bitmap`,
      gsrnamespace: "6",
      gsrlimit: String(perPage),
      gsroffset: String(Math.max(0, input.page - 1) * perPage),
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "640",
      format: "json",
      formatversion: "2",
    });
    const payload = await providerFetch(`https://commons.wikimedia.org/w/api.php?${params}`) as WikimediaResponse;
    return mapWikimediaResponse(payload, input.query);
  },
};
