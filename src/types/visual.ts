import type { ProviderStatus, VisualOrientation } from "@/lib/providers/types";

export interface VisualItem {
  id: string;
  source: string;
  sourceLabel: string;
  title: string;
  description: string | null;
  thumbnailUrl: string;
  previewUrl: string;
  fullUrl: string;
  sourceUrl: string;
  creator: string | null;
  creatorUrl: string | null;
  license: string | null;
  licenseUrl: string | null;
  width: number | null;
  height: number | null;
  orientation: VisualOrientation | null;
  color: string | null;
  tags: string[];
  attribution: string | null;
  downloadLocation?: string | null;
}

export interface VisualSearchResponse {
  items: VisualItem[];
  page: number;
  perPage: number;
  hasMore: boolean;
  nextPage: number | null;
  providers: ProviderStatus[];
  providerErrors: Array<{ id: string; message: string }>;
  cached: boolean;
}

export interface VisualSearchParams {
  q?: string;
  category?: string;
  orientation?: VisualOrientation | "";
  color?: string;
  minWidth?: number;
  minHeight?: number;
  source?: string;
  sort?: "trending" | "popular" | "latest" | "recommended";
  page?: number;
  perPage?: number;
}

export interface VisualCapabilities {
  providers: ProviderStatus[];
  imageGeneration: boolean;
  imageGenerationModel: string | null;
  compositionAssistant: boolean;
}

export interface LocalVisualSave {
  id: string;
  title: string;
  thumbnailUrl: string;
  fullUrl: string;
  source: string;
  sourceUrl: string;
  creator: string | null;
  license: string | null;
  width: number | null;
  height: number | null;
  color: string | null;
  savedAt: string;
}
