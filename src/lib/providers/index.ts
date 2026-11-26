import { getServerEnv } from "@/lib/env";
import { communityProvider } from "./community";
import { openverseProvider } from "./openverse";
import { pexelsProvider } from "./pexels";
import { unsplashProvider } from "./unsplash";
import { wikimediaProvider } from "./wikimedia";
import type { ProviderAdapter, ProviderStatus } from "./types";

const adapters: ProviderAdapter[] = [
  communityProvider,
  wikimediaProvider,
  openverseProvider,
  unsplashProvider,
  pexelsProvider,
];

export function listProviders(): ProviderAdapter[] {
  return adapters;
}

export function providerStatuses(): ProviderStatus[] {
  return adapters.map((adapter) => ({
    id: adapter.id,
    label: adapter.label,
    homepage: adapter.homepage,
    attribution: adapter.attribution,
    requiresKey: adapter.requiresKey,
    configured: adapter.isConfigured(),
    note: adapter.id === "community"
      ? "Community posts are always included."
      : adapter.id === "wikimedia"
        ? "Keyless. Openly licensed media with attribution."
        : adapter.id === "openverse"
          ? "Keyless anonymous access. Optional OAuth credentials raise the rate limit."
          : adapter.id === "unsplash"
            ? (adapter.isConfigured() ? "Configured." : "Add UNSPLASH_ACCESS_KEY to enable.")
            : (adapter.isConfigured() ? "Configured." : "Add PEXELS_API_KEY to enable."),
  }));
}

export function selectProviders(source?: string | null): ProviderAdapter[] {
  const configured = adapters.filter((adapter) => adapter.isConfigured());
  if (!source) return configured;
  return configured.filter((adapter) => adapter.id === source);
}

export function providerTimeoutMs() {
  return getServerEnv().VISUAL_PROVIDER_TIMEOUT_MS;
}

export { communityProvider, openverseProvider, pexelsProvider, unsplashProvider, wikimediaProvider };
export type { ProviderAdapter, ProviderAsset, ProviderStatus, ProviderSearchInput, ProviderSafetyStatus } from "./types";
