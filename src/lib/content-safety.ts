import type { ProviderAsset } from "@/lib/providers/types";

export type ContentSafetyStatus = "safe" | "blocked" | "unknown";

export class ContentSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentSafetyError";
  }
}

/**
 * MOTIF is general-audience by default. These terms are deliberately
 * conservative: an asset is excluded when provider metadata identifies
 * sexual content, nudity, or a common adult-content marker.
 */
const BLOCKED_PATTERNS: RegExp[] = [
  /\b(?:porn|porno|pornographic|xxx|nsfw|not\s+safe\s+for\s+work)\b/i,
  /\b(?:hentai|ecchi|erotic|sex(?:ual)?|sexually|fetish|explicit)\b/i,
  /\b(?:nude|nudity|naked|topless|bottomless|undressed|partially\s+nude)\b/i,
  /\b(?:lingerie|underwear|bikini\s+model|onlyfans|adult\s+content)\b/i,
  /\b(?:breast|breasts|boobs|genitals|pornstar|sex\s+worker)\b/i,
  /\b(?:sugoi\s+oppai|sexualized|suggestive\s+pose|fan\s+service)\b/i,
];

const BLOCKED_METADATA_KEYS = new Set([
  "mature",
  "adult",
  "nsfw",
  "explicit",
  "nudity",
  "sexual",
  "sexually_suggestive",
]);

function hasBlockedMetadataFlag(value: unknown, depth = 0): boolean {
  if (depth > 3 || !value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((entry) => hasBlockedMetadataFlag(entry, depth + 1));
  return Object.entries(value).some(([key, entry]) => {
    if (BLOCKED_METADATA_KEYS.has(key.toLowerCase())) {
      if (entry === true || entry === 1) return true;
      if (typeof entry === "string" && /^(true|yes|1|blocked|explicit)$/i.test(entry.trim())) return true;
    }
    return hasBlockedMetadataFlag(entry, depth + 1);
  });
}

function stringsFromUnknown(value: unknown, depth = 0): string[] {
  if (depth > 3 || value == null) return [];
  if (typeof value === "string") return [value];
  if (typeof value === "number" || typeof value === "boolean") return [String(value)];
  if (Array.isArray(value)) return value.flatMap((entry) => stringsFromUnknown(entry, depth + 1));
  if (typeof value === "object") {
    return Object.entries(value).flatMap(([key, entry]) => [
      BLOCKED_METADATA_KEYS.has(key.toLowerCase()) ? String(entry) : "",
      ...stringsFromUnknown(entry, depth + 1),
    ]);
  }
  return [];
}

export function containsBlockedContent(value: unknown): boolean {
  const text = stringsFromUnknown(value).join(" ");
  return BLOCKED_PATTERNS.some((pattern) => pattern.test(text));
}

export function textSafetyStatus(values: unknown[]): ContentSafetyStatus {
  return values.some((value) => containsBlockedContent(value)) ? "blocked" : "safe";
}

/**
 * Provider adapters must mark a result safe after applying their official
 * safe-search setting. We still run the metadata screen here so a provider
 * cannot bypass the backend safety boundary with a bad title/tag response.
 */
export function screenProviderAsset(asset: ProviderAsset): ProviderAsset | null {
  if (asset.safetyStatus !== "safe") return null;
  if (hasBlockedMetadataFlag(asset.metadata)) return null;
  if (containsBlockedContent([
    asset.title,
    asset.description,
    asset.tags,
    asset.creator,
    asset.metadata,
  ])) return null;
  return asset;
}

export function blockedUploadText(values: unknown[]): string | null {
  if (!values.some((value) => containsBlockedContent(value))) return null;
  return "This submission contains content that is not allowed on a general-audience platform.";
}

export function assertSafeSubmissionText(values: unknown[]) {
  const message = blockedUploadText(values);
  if (message) throw new ContentSafetyError(message);
}
