import type { ProviderAsset, VisualOrientation } from "./types";

export class ProviderError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
    this.name = "ProviderError";
  }
}

export function orientationOf(width?: number | null, height?: number | null): VisualOrientation | null {
  if (!width || !height) return null;
  const ratio = width / height;
  if (ratio > 1.05) return "landscape";
  if (ratio < 0.95) return "portrait";
  return "square";
}

export function normalizeHex(value?: string | null): string | null {
  if (!value) return null;
  const raw = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw.split("").map((part) => `${part}${part}`).join("").toUpperCase()}`;
  }
  return null;
}

export interface Rgb { r: number; g: number; b: number }

export function hexToRgb(hex: string): Rgb | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function colorDistance(a: Rgb, b: Rgb) {
  const mean = (a.r + b.r) / 2;
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt((2 + mean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - mean) / 256) * db * db);
}

export type ColorFamily =
  | "black" | "white" | "gray" | "red" | "orange" | "yellow" | "green"
  | "turquoise" | "blue" | "violet" | "pink" | "brown";

/** Coarse, human-readable colour family used for provider query params. */
export function colorFamily(hex: string): ColorFamily | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const max = Math.max(rgb.r, rgb.g, rgb.b);
  const min = Math.min(rgb.r, rgb.g, rgb.b);
  const lightness = (max + min) / 510;
  const saturation = max === 0 ? 0 : (max - min) / max;

  if (lightness < 0.12) return "black";
  if (lightness > 0.94 && saturation < 0.12) return "white";
  if (saturation < 0.12) return "gray";
  if (lightness < 0.32 && rgb.r > rgb.b * 1.15 && rgb.g < rgb.r * 0.8) return "brown";

  let hue = 0;
  const delta = max - min || 1;
  if (max === rgb.r) hue = ((rgb.g - rgb.b) / delta) % 6;
  else if (max === rgb.g) hue = (rgb.b - rgb.r) / delta + 2;
  else hue = (rgb.r - rgb.g) / delta + 4;
  hue = (hue * 60 + 360) % 360;

  if (hue < 15 || hue >= 345) return "red";
  if (hue < 42) return "orange";
  if (hue < 68) return "yellow";
  if (hue < 155) return "green";
  if (hue < 190) return "turquoise";
  if (hue < 250) return "blue";
  if (hue < 290) return "violet";
  if (hue < 345) return "pink";
  return "red";
}

export function nearestProviderColor(hex: string, palette: string[]): string | null {
  const family = colorFamily(hex);
  if (!family) return null;
  if (palette.includes(family)) return family;
  const fallbacks: Record<ColorFamily, string[]> = {
    black: ["black", "black_and_white"],
    white: ["white", "black_and_white"],
    gray: ["gray", "black_and_white"],
    red: ["red"],
    orange: ["orange", "yellow"],
    yellow: ["yellow", "orange"],
    green: ["green"],
    turquoise: ["turquoise", "teal", "green"],
    blue: ["blue"],
    violet: ["violet", "purple"],
    pink: ["pink", "magenta"],
    brown: ["brown", "orange"],
  };
  for (const candidate of fallbacks[family]) if (palette.includes(candidate)) return candidate;
  return null;
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

export function cleanText(value: unknown, max = 300): string {
  if (typeof value !== "string") return "";
  const decoded = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
  return decoded.slice(0, max);
}

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function dedupeAssets(assets: ProviderAsset[]): ProviderAsset[] {
  const seen = new Set<string>();
  const urls = new Set<string>();
  const fingerprints = new Set<string>();
  const output: ProviderAsset[] = [];
  for (const asset of assets) {
    const key = `${asset.source}:${asset.externalId}`;
    const urlKey = asset.fullUrl.split("?")[0] ?? asset.fullUrl;
    const title = cleanText(asset.title, 180).toLowerCase();
    const creator = cleanText(asset.creator, 120).toLowerCase();
    const fingerprint = title && creator && title.length > 10
      ? `${title}|${creator}|${asset.width ?? 0}x${asset.height ?? 0}`
      : "";
    if (seen.has(key) || urls.has(urlKey) || (fingerprint && fingerprints.has(fingerprint))) continue;
    seen.add(key);
    urls.add(urlKey);
    if (fingerprint) fingerprints.add(fingerprint);
    output.push(asset);
  }
  return output;
}

export function normalizeAsset(input: Partial<ProviderAsset> & { source: string; externalId: string }): ProviderAsset | null {
  const thumbnailUrl = safeHttpUrl(input.thumbnailUrl);
  const previewUrl = safeHttpUrl(input.previewUrl) ?? thumbnailUrl;
  const fullUrl = safeHttpUrl(input.fullUrl) ?? previewUrl;
  const sourceUrl = safeHttpUrl(input.sourceUrl);
  if (!thumbnailUrl || !previewUrl || !fullUrl || !sourceUrl) return null;

  const width = Number.isFinite(input.width) && (input.width ?? 0) > 0 ? Math.round(input.width!) : null;
  const height = Number.isFinite(input.height) && (input.height ?? 0) > 0 ? Math.round(input.height!) : null;
  const title = cleanText(input.title, 180) || "Untitled reference";
  const tags = Array.isArray(input.tags)
    ? Array.from(new Set(input.tags.map((tag) => cleanText(tag, 40)).filter(Boolean))).slice(0, 12)
    : [];

  return {
    source: input.source,
    externalId: String(input.externalId).slice(0, 200),
    title,
    description: cleanText(input.description, 600) || null,
    thumbnailUrl,
    previewUrl,
    fullUrl,
    sourceUrl,
    creator: cleanText(input.creator, 120) || null,
    creatorUrl: safeHttpUrl(input.creatorUrl),
    license: cleanText(input.license, 120) || null,
    licenseUrl: safeHttpUrl(input.licenseUrl),
    width,
    height,
    orientation: input.orientation ?? orientationOf(width, height),
    color: normalizeHex(input.color),
    tags,
    attribution: cleanText(input.attribution, 240) || null,
    categorySlug: cleanText(input.categorySlug, 80) || null,
    safetyStatus: input.safetyStatus ?? "unknown",
    safetySource: cleanText(input.safetySource, 120) || null,
    engagement: Number.isFinite(input.engagement) ? Math.max(0, Number(input.engagement)) : undefined,
    metadata: input.metadata && typeof input.metadata === "object" ? input.metadata : null,
  };
}

export async function providerFetch(url: string, init: RequestInit = {}, timeoutMs = 7000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "VYN/1.0 (visual discovery; https://github.com/lelixn/vyn)",
        ...init.headers,
      },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new ProviderError(`Provider responded with ${response.status}`, response.status);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ProviderError("Provider timed out");
    }
    throw new ProviderError(error instanceof Error ? error.message : "Provider request failed");
  } finally {
    clearTimeout(timer);
  }
}
