import { describe, expect, it } from "vitest";
import { screenProviderAsset } from "@/lib/content-safety";
import { createSearchPlan, rankAssets } from "@/lib/search/relevance";
import type { ProviderAsset } from "@/lib/providers/types";
import { collectProviderResults } from "@/lib/search/provider-results";

function asset(
  title: string,
  tags: string[],
  sourceUrl = `https://example.test/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
): ProviderAsset {
  return {
    source: "test",
    externalId: title,
    title,
    description: null,
    thumbnailUrl: `${sourceUrl}/thumb.jpg`,
    previewUrl: `${sourceUrl}/preview.jpg`,
    fullUrl: `${sourceUrl}/full.jpg`,
    sourceUrl,
    creator: "Test creator",
    creatorUrl: "https://example.test/creator",
    license: "Test license",
    licenseUrl: "https://example.test/license",
    width: 1600,
    height: 900,
    orientation: "landscape",
    color: "#171714",
    tags,
    safetyStatus: "safe",
    safetySource: "test",
    metadata: {},
  };
}

const queryFixtures: Array<{ query: string; relevant: ProviderAsset; unrelated: ProviderAsset }> = [
  {
    query: "Anime",
    relevant: asset("Anime character illustration wallpaper", ["anime", "illustration", "character"]),
    unrelated: asset("BMW M4 studio photograph", ["automotive", "car"]),
  },
  {
    query: "Berserk",
    relevant: asset("Berserk manga Guts artwork", ["Berserk", "manga", "Guts"]),
    unrelated: asset("Berserk combat drone", ["Berserk", "military"]),
  },
  {
    query: "Guts",
    relevant: asset("Guts from Berserk character art", ["Guts", "Berserk", "anime"]),
    unrelated: asset("Guts Muths street photograph", ["street", "architecture"]),
  },
  {
    query: "Naruto",
    relevant: asset("Naruto anime character illustration", ["Naruto", "anime", "manga"]),
    unrelated: asset("Naruto whirlpools landscape", ["Naruto", "water", "landscape"]),
  },
  {
    query: "Cyberpunk",
    relevant: asset("Cyberpunk neon city digital art", ["cyberpunk", "neon", "futuristic"]),
    unrelated: asset("Cyberpunk combat drone documentation", ["cyberpunk", "military"]),
  },
  {
    query: "BMW M4",
    relevant: asset("BMW M4 automotive photography", ["BMW M4", "automotive", "car"]),
    unrelated: asset("M4 industrial machine", ["machinery", "factory"]),
  },
  {
    query: "Minimalist architecture",
    relevant: asset("Minimalist architecture concrete facade", ["minimalism", "architecture"]),
    unrelated: asset("Minimalist abstract painting", ["minimalism", "painting"]),
  },
  {
    query: "Nature wallpaper",
    relevant: asset("Nature landscape wallpaper", ["nature", "landscape", "wallpaper"]),
    unrelated: asset("Nature documentary logo", ["nature", "logo"]),
  },
  {
    query: "Japanese typography",
    relevant: asset("Japanese typography and kanji lettering", ["Japanese typography", "kanji", "lettering"]),
    unrelated: asset("Japanese garden photography", ["Japanese", "garden"]),
  },
  {
    query: "UI design",
    relevant: asset("UI design dashboard interface", ["UI", "UX", "interface"]),
    unrelated: asset("UI radio hardware photograph", ["radio", "hardware"]),
  },
  {
    query: "Abstract art",
    relevant: asset("Abstract art geometric painting", ["abstract", "art", "geometric"]),
    unrelated: asset("Abstract art exhibition logo", ["abstract", "logo"]),
  },
  {
    query: "Gaming wallpaper",
    relevant: asset("Gaming video game wallpaper", ["gaming", "video game", "wallpaper"]),
    unrelated: asset("Gaming laptop product logo", ["gaming", "logo"]),
  },
];

describe("search relevance and safety", () => {
  it.each(queryFixtures)("keeps relevant results above unrelated results for $query", ({ query, relevant, unrelated }) => {
    const ranked = rankAssets([unrelated, relevant], createSearchPlan(query), 10);
    expect(ranked[0]?.asset.title).toBe(relevant.title);
    expect(ranked.some((entry) => entry.asset.title === unrelated.title)).toBe(false);
  });

  it("filters explicit provider metadata and unknown safety states", () => {
    const explicit = asset("Anime beach artwork", ["anime", "Nude or partially nude women"]);
    const unknown = { ...asset("Anime character illustration", ["anime", "illustration"]), safetyStatus: "unknown" as const };
    const flagged = { ...asset("Anime character illustration", ["anime", "illustration"]), metadata: { adult: true } };
    expect(screenProviderAsset(explicit)).toBeNull();
    expect(screenProviderAsset(unknown)).toBeNull();
    expect(screenProviderAsset(flagged)).toBeNull();
  });

  it("keeps provider expansion narrow enough for upstream AND search", () => {
    const plan = createSearchPlan("Anime");
    expect(plan.providerQuery.split(/\s+/).length).toBeLessThanOrEqual(3);
    expect(plan.providerQuery.toLowerCase()).toContain("anime");
  });

  it("supports negative keywords and exact phrase ranking", () => {
    const plan = createSearchPlan('"Berserk manga" -cosplay');
    const exact = asset("Berserk manga artwork", ["Berserk", "manga"]);
    const cosplay = asset("Berserk cosplay photograph", ["Berserk", "manga", "cosplay"]);
    const ranked = rankAssets([cosplay, exact], plan, 10);
    expect(ranked.map((entry) => entry.asset.title)).toEqual(["Berserk manga artwork"]);
  });

  it("does not return unrelated assets to fill an empty query", () => {
    const ranked = rankAssets([
      asset("Random landscape", ["nature"]),
      asset("Unsafe anime", ["anime", "hentai"]),
    ], createSearchPlan("Berserk"), 10);
    expect(ranked).toHaveLength(0);
  });

  it("does not turn a negative-only query into a popular-results fallback", () => {
    expect(rankAssets([asset("Random landscape", ["nature"])], createSearchPlan("-cosplay"), 10)).toHaveLength(0);
  });

  it("does not treat provider request metadata as a content match", () => {
    const echoed = {
      ...asset("Guts Pie Earshot concert photograph", ["music", "concert"]),
      metadata: { query: "Berserk", categories: "Music festivals" },
    };
    expect(rankAssets([echoed], createSearchPlan("Berserk"), 10)).toHaveLength(0);
  });

  it("keeps healthy provider results when another provider fails", async () => {
    const result = await collectProviderResults([
      { id: "healthy", search: async () => [asset("Anime character illustration", ["anime", "illustration"])] },
      { id: "down", search: async () => { throw new Error("timeout"); } },
    ]);
    expect(result.assets).toHaveLength(1);
    expect(result.errors).toEqual([{ id: "down", message: "timeout" }]);
  });
});
