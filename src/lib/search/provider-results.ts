import type { ProviderAsset } from "@/lib/providers/types";

export interface ProviderSearchJob {
  id: string;
  search: () => Promise<ProviderAsset[]>;
}

export interface ProviderSearchCollection {
  assets: ProviderAsset[];
  errors: Array<{ id: string; message: string }>;
}

/** Isolates one provider failure so a degraded provider cannot blank discovery. */
export async function collectProviderResults(jobs: ProviderSearchJob[]): Promise<ProviderSearchCollection> {
  const settled = await Promise.allSettled(jobs.map(async (job) => {
    try {
      return { id: job.id, assets: await job.search() };
    } catch (error) {
      throw Object.assign(new Error(error instanceof Error ? error.message : "Provider unavailable"), { providerId: job.id });
    }
  }));
  const assets: ProviderAsset[] = [];
  const errors: Array<{ id: string; message: string }> = [];

  for (const result of settled) {
    if (result.status === "fulfilled") {
      assets.push(...result.value.assets);
    } else {
      errors.push({
        id: (result.reason as { providerId?: string })?.providerId ?? "provider",
        message: result.reason instanceof Error ? result.reason.message : "Provider unavailable",
      });
    }
  }
  return { assets, errors };
}
