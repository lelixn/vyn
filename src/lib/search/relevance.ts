import { categoryById } from "@/lib/discovery/categories";
import { screenProviderAsset } from "@/lib/content-safety";
import type { ProviderAsset } from "@/lib/providers/types";

const STOP_WORDS = new Set([
  "a", "an", "and", "art", "as", "by", "for", "from", "in", "of", "on",
  "or", "the", "to", "with",
]);

const LOW_SIGNAL_TERMS = /\b(?:dvd|disc|album|book|magazine|screenshot|logo|icon)\b/i;

interface Concept {
  aliases: string[];
  terms: string[];
  context: string[];
}

/**
 * Small, explicit concept vocabulary. It is intentionally transparent and
 * versioned in source instead of silently handing a specific query to an
 * unrelated "popular" search. A future embedding service can add a score to
 * this plan without replacing exact matching.
 */
const CONCEPTS: Concept[] = [
  {
    aliases: ["anime", "manga", "anime art"],
    terms: ["anime", "manga", "illustration", "character art", "drawing", "wallpaper", "cosplay", "animation"],
    context: ["anime", "manga", "illustration", "character", "drawing", "wallpaper", "cosplay", "animation"],
  },
  {
    aliases: ["berserk", "guts", "griffith", "band of the hawk"],
    terms: ["berserk", "guts", "griffith", "band of the hawk", "manga", "anime", "character art", "dark fantasy"],
    context: ["manga", "anime", "guts", "griffith", "band of the hawk", "character", "dark fantasy"],
  },
  {
    aliases: ["naruto", "shippuden", "sasuke"],
    terms: ["naruto", "shippuden", "sasuke", "manga", "anime", "cosplay", "character"],
    context: ["manga", "anime", "shippuden", "sasuke", "cosplay", "character"],
  },
  {
    aliases: ["cyberpunk", "cyberpunk 2077"],
    terms: ["cyberpunk", "futuristic", "neon", "sci-fi", "science fiction", "dystopian", "cityscape", "digital art"],
    context: ["futuristic", "neon", "sci-fi", "science fiction", "dystopian", "cityscape", "digital art"],
  },
  {
    aliases: ["bmw m4", "m4", "bmw"],
    terms: ["bmw m4", "bmw", "automotive", "car", "vehicle", "coupe", "motor vehicle", "car photography"],
    context: ["automotive", "car", "vehicle", "coupe", "motor vehicle", "photography"],
  },
  {
    aliases: ["cars", "car", "automotive", "motorcycle", "motorcycles"],
    terms: ["automotive", "car", "vehicle", "motorcycle", "motorsport", "automobile", "photography"],
    context: ["automotive", "car", "vehicle", "motorcycle", "motorsport", "automobile"],
  },
  {
    aliases: ["minimalist architecture", "minimalist", "minimalism"],
    terms: ["minimalist", "minimalism", "architecture", "architectural", "building", "facade", "interior", "geometry", "negative space"],
    context: ["architecture", "architectural", "building", "facade", "interior", "geometry"],
  },
  {
    aliases: ["nature wallpaper", "nature", "landscape"],
    terms: ["nature", "landscape", "mountain", "forest", "river", "outdoor", "wallpaper", "scenery"],
    context: ["nature", "landscape", "mountain", "forest", "river", "outdoor", "scenery"],
  },
  {
    aliases: ["japanese typography", "typography", "lettering"],
    terms: ["japanese", "typography", "lettering", "kanji", "hiragana", "calligraphy", "type"],
    context: ["typography", "lettering", "kanji", "hiragana", "calligraphy", "type"],
  },
  {
    aliases: ["ui design", "ux design", "ui", "ux"],
    terms: ["ui", "ux", "interface", "user interface", "dashboard", "web design", "product design"],
    context: ["ui", "ux", "interface", "dashboard", "web design", "product design"],
  },
  {
    aliases: ["abstract art", "abstract"],
    terms: ["abstract", "abstract art", "geometric", "painting", "color", "shapes", "art"],
    context: ["abstract", "geometric", "painting", "shapes", "art"],
  },
  {
    aliases: ["gaming wallpaper", "gaming", "video game", "game"],
    terms: ["gaming", "video game", "game art", "wallpaper", "character", "gameplay", "digital art"],
    context: ["gaming", "video game", "game art", "gameplay", "character", "digital art"],
  },
];

export interface SearchPlan {
  originalQuery: string;
  normalizedQuery: string;
  tokens: string[];
  negativeTerms: string[];
  phrases: string[];
  semanticTerms: string[];
  contextTerms: string[];
  categoryId: string | null;
  categoryTerms: string[];
  providerQuery: string;
  requiresContext: boolean;
}

export interface RelevanceScore {
  score: number;
  primaryCoverage: number;
  directMatches: number;
  semanticMatches: number;
  categoryMatch: boolean;
  reasons: string[];
}

export interface RankedAsset {
  asset: ProviderAsset;
  relevance: RelevanceScore;
}

function normalizeText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokensOf(value: string) {
  return normalizeText(value).split(" ").filter(Boolean);
}

function stem(token: string) {
  if (token.length > 5 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith("s")) return token.slice(0, -1);
  return token;
}

function tokenLike(actual: string, expected: string) {
  return actual === expected || stem(actual) === stem(expected);
}

function termInText(term: string, text: string) {
  const normalizedTerm = normalizeText(term);
  const normalizedText = normalizeText(text);
  if (!normalizedTerm || !normalizedText) return false;
  if (normalizedText.includes(normalizedTerm)) return true;
  const expected = normalizedTerm.split(" ");
  const actual = normalizedText.split(" ");
  return expected.every((part) => actual.some((candidate) => tokenLike(candidate, part)));
}

function matchesAnyTerm(terms: string[], text: string) {
  return terms.some((term) => termInText(term, text));
}

function parseQuery(query: string) {
  const negativeTerms = Array.from(query.matchAll(/(?:^|\s)-(?:"([^"]+)"|([^\s]+))/g))
    .map((match) => match[1] ?? match[2] ?? "")
    .map(normalizeText)
    .filter(Boolean);
  const positive = query.replace(/(?:^|\s)-(?:"[^"]+"|[^\s]+)/g, " ").replace(/\s+/g, " ").trim();
  const phrases = Array.from(positive.matchAll(/"([^"]+)"/g)).map((match) => normalizeText(match[1] ?? "")).filter(Boolean);
  return { positive, negativeTerms, phrases };
}

function conceptForQuery(query: string) {
  const normalized = normalizeText(query);
  const queryTokens = tokensOf(query);
  return CONCEPTS.filter((concept) => concept.aliases.some((alias) => {
    const normalizedAlias = normalizeText(alias);
    return normalized === normalizedAlias || (normalizedAlias.includes(" ") && termInText(alias, query)) ||
      (queryTokens.length === 1 && queryTokens.includes(normalizedAlias));
  }));
}

function categoryTerms(categoryId: string | null) {
  const category = categoryById(categoryId);
  if (!category) return [];
  const labelTerms = tokensOf(category.label);
  const queryTerms = tokensOf(category.query);
  return Array.from(new Set([...labelTerms, ...queryTerms]));
}

export function createSearchPlan(query = "", categoryId?: string | null): SearchPlan {
  const originalQuery = query.trim().slice(0, 120);
  const parsed = parseQuery(originalQuery);
  const normalizedQuery = normalizeText(parsed.positive);
  const tokens = tokensOf(parsed.positive).filter((token) => !STOP_WORDS.has(token));
  const concepts = conceptForQuery(parsed.positive);
  const categoryIdValue = categoryId ?? null;
  const categoryTermsValue = categoryTerms(categoryIdValue);
  const semanticTerms = Array.from(new Set([
    ...tokens,
    ...concepts.flatMap((concept) => concept.terms),
    ...categoryTermsValue,
  ]));
  const contextTerms = Array.from(new Set(concepts.flatMap((concept) => concept.context)))
    .filter((term) => !tokens.some((token) => termInText(term, token) || termInText(token, term)));
  // Upstream text search engines often treat adjacent terms as an AND query.
  // Keep expansion deliberately narrow so recall is improved without turning
  // a useful query such as "anime" into an impossible eight-term query.
  const providerExpansion = concepts.flatMap((concept) => concept.terms).filter((term) => !termInText(term, parsed.positive)).slice(0, 1);
  const categoryQuery = categoryById(categoryIdValue)?.query ?? "";
  const providerQuery = [parsed.positive, categoryQuery, ...providerExpansion].filter(Boolean).join(" ").trim() || "featured picture";

  return {
    originalQuery,
    normalizedQuery,
    tokens,
    negativeTerms: parsed.negativeTerms,
    phrases: parsed.phrases,
    semanticTerms,
    contextTerms,
    categoryId: categoryIdValue,
    categoryTerms: categoryTermsValue,
    providerQuery,
    requiresContext: concepts.length > 0 && concepts.some((concept) => concept.context.length > 0),
  };
}

function assetText(asset: ProviderAsset) {
  // Provider adapters echo the request in metadata for diagnostics. It is not
  // evidence that the image matches the request and must never contribute to
  // relevance (otherwise every result would appear to match every token).
  const metadataText = asset.metadata
    ? Object.entries(asset.metadata)
      .filter(([key]) => !/query/i.test(key))
      .map(([, value]) => typeof value === "string" ? value : "")
      .join(" ")
    : "";
  return {
    title: asset.title,
    description: asset.description ?? "",
    tags: (asset.tags ?? []).join(" "),
    creator: asset.creator ?? "",
    metadata: metadataText,
    all: [asset.title, asset.description ?? "", (asset.tags ?? []).join(" "), asset.creator ?? "", metadataText].join(" "),
  };
}

function engagementOf(asset: ProviderAsset) {
  const value = asset.engagement ?? (
    typeof asset.metadata?.engagement === "number" ? asset.metadata.engagement : 0
  );
  return Math.min(8, Math.max(0, Math.log10(Math.max(0, value) + 1) * 2));
}

function directOrSemanticMatch(token: string, text: string, plan: SearchPlan) {
  if (termInText(token, text)) return { direct: true, semantic: false };
  const related = plan.semanticTerms.filter((term) => !plan.tokens.includes(term) && termInText(term, text));
  return { direct: false, semantic: related.length > 0 };
}

function categoryMatch(asset: ProviderAsset, plan: SearchPlan, text: ReturnType<typeof assetText>) {
  if (!plan.categoryId) return false;
  const explicitCategory = asset.categorySlug ?? (
    typeof asset.metadata?.categorySlug === "string" ? asset.metadata.categorySlug : ""
  );
  if (explicitCategory && explicitCategory === plan.categoryId) return true;
  return matchesAnyTerm(plan.categoryTerms, text.all);
}

export function scoreAsset(asset: ProviderAsset, plan: SearchPlan): RelevanceScore | null {
  const text = assetText(asset);
  const negativeHit = plan.negativeTerms.some((term) => termInText(term, text.all));
  if (negativeHit) return null;
  if (!screenProviderAsset(asset)) return null;
  if (plan.originalQuery && !plan.normalizedQuery && !plan.categoryId) return null;

  const categoryIsMatch = categoryMatch(asset, plan, text);
  if (!plan.normalizedQuery && plan.categoryId && !categoryIsMatch) return null;

  let directMatches = 0;
  let semanticMatches = 0;
  const reasons: string[] = [];
  const primaryMatches = plan.tokens.map((token) => {
    const match = directOrSemanticMatch(token, text.all, plan);
    if (match.direct) directMatches += 1;
    else if (match.semantic) semanticMatches += 1;
    return match.direct || match.semantic;
  });
  const primaryCoverage = plan.tokens.length
    ? primaryMatches.filter(Boolean).length / plan.tokens.length
    : plan.categoryId ? (categoryIsMatch ? 1 : 0) : 1;
  const directCoverage = plan.tokens.length ? directMatches / plan.tokens.length : primaryCoverage;

  // Semantic terms improve recall and tie-breaking, but must not turn an
  // unrelated asset into a result for an exact named query.
  if (plan.tokens.length && directMatches === 0) return null;
  if (plan.tokens.length > 1 && directCoverage < 0.5) return null;
  if (plan.requiresContext && plan.contextTerms.length && !matchesAnyTerm(plan.contextTerms, text.all)) return null;
  if (LOW_SIGNAL_TERMS.test(`${text.title} ${text.tags}`) && !plan.tokens.some((token) => LOW_SIGNAL_TERMS.test(token))) return null;

  let score = 0;
  if (plan.normalizedQuery && normalizeText(asset.title) === plan.normalizedQuery) {
    score += 130;
    reasons.push("exact title");
  } else if (plan.normalizedQuery && normalizeText(asset.title).includes(plan.normalizedQuery)) {
    score += 95;
    reasons.push("title phrase");
  }
  for (const phrase of plan.phrases) {
    if (termInText(phrase, text.title)) {
      score += 35;
      reasons.push("exact phrase");
    }
  }
  score += directMatches * 24;
  score += semanticMatches * 6; // Semantic similarity is a tie-breaker, never the primary gate.
  score += primaryCoverage * 36;
  if (matchesAnyTerm(plan.semanticTerms, text.title)) score += 18;
  if (matchesAnyTerm(plan.semanticTerms, text.tags)) score += 14;
  if (matchesAnyTerm(plan.semanticTerms, text.description)) score += 7;
  if (categoryIsMatch) {
    score += 28;
    reasons.push("category match");
  }
  score += engagementOf(asset);
  score += asset.source === "community" ? 5 : 3;

  return { score, primaryCoverage, directMatches, semanticMatches, categoryMatch: categoryIsMatch, reasons };
}

export function rankAssets(assets: ProviderAsset[], plan: SearchPlan, limit = 40): RankedAsset[] {
  const seen = new Set<string>();
  const ranked: RankedAsset[] = [];
  for (const asset of assets) {
    const result = scoreAsset(asset, plan);
    if (!result || result.score < (plan.normalizedQuery || plan.categoryId ? 22 : 0)) continue;
    const canonical = [
      asset.sourceUrl,
      asset.fullUrl.split("?")[0],
      normalizeText(asset.title) && asset.creator ? `${normalizeText(asset.title)}|${normalizeText(asset.creator)}|${asset.width ?? 0}x${asset.height ?? 0}` : "",
    ].find(Boolean) ?? `${asset.source}:${asset.externalId}`;
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    ranked.push({ asset, relevance: result });
  }

  return ranked
    .sort((a, b) => b.relevance.score - a.relevance.score)
    .slice(0, limit);
}
