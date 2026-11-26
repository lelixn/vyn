export type VisualOrientation = "landscape" | "portrait" | "square";
export type ProviderSafetyStatus = "safe" | "blocked" | "unknown";

export interface ProviderSearchInput {
  query: string;
  /** Provider-facing expanded query. The original query remains in `query`. */
  expandedQuery?: string;
  page: number;
  perPage: number;
  sort?: "trending" | "popular" | "latest" | "recommended";
  orientation?: VisualOrientation | null;
  color?: string | null;
  minWidth?: number | null;
  minHeight?: number | null;
  categorySlug?: string | null;
  safeSearch?: boolean;
}

/** Normalized shape every provider adapter must return. */
export interface ProviderAsset {
  source: string;
  externalId: string;
  title: string;
  description?: string | null;
  thumbnailUrl: string;
  previewUrl: string;
  fullUrl: string;
  sourceUrl: string;
  creator?: string | null;
  creatorUrl?: string | null;
  license?: string | null;
  licenseUrl?: string | null;
  width?: number | null;
  height?: number | null;
  orientation?: VisualOrientation | null;
  color?: string | null;
  tags?: string[];
  attribution?: string | null;
  categorySlug?: string | null;
  safetyStatus?: ProviderSafetyStatus;
  safetySource?: string | null;
  engagement?: number;
  metadata?: Record<string, unknown> | null;
}

export interface ProviderAdapter {
  id: string;
  label: string;
  homepage: string;
  /** Short line shown in the discovery filter and detail view. */
  attribution: string;
  requiresKey: boolean;
  isConfigured(): boolean;
  search(input: ProviderSearchInput): Promise<ProviderAsset[]>;
}

export interface ProviderStatus {
  id: string;
  label: string;
  homepage: string;
  attribution: string;
  requiresKey: boolean;
  configured: boolean;
  note?: string;
}
