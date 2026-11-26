# Search quality

## Goal

MOTIF search is precision-first. A query with no relevant results returns an
empty state; it is never padded with unrelated popular images.

## Ranking pipeline

1. Normalize Unicode, punctuation, casing, and simple inflections.
2. Parse quoted phrases and user negative keywords such as `-cosplay`.
3. Keep the original query as the primary signal.
4. Add transparent concept expansion only for known intents (anime, Berserk,
   Naruto, cyberpunk, automotive, architecture, nature, typography, UI,
   abstract art, and gaming).
5. Query each configured official provider with the original and constrained
   context terms.
6. Reject unknown or blocked safety states before ranking.
7. Score exact title and phrase matches highest, followed by title token
   coverage, tags, descriptions, category, semantic concept overlap, source
   quality, and engagement.
8. Remove duplicate IDs, canonical URLs, and matching title/creator/dimension
   fingerprints.

Semantic expansion is a tie-breaker and recall aid. It cannot make an asset
pass when it has no primary query coverage or required category context.
Provider request echoes stored in diagnostic metadata are excluded from scoring,
and a narrow provider expansion falls back to the original query when an
upstream engine treats expansion terms as mandatory.

## Safety boundary

Openverse requests `mature=false`; Unsplash requests `content_filter=high`.
Every normalized provider result is then screened on the server for blocked
sexual, nude, and explicit metadata. Assets without a provider safety status
are rejected. Community results only come from `PUBLISHED` posts, while new
uploads are held as `PENDING_REVIEW` until a moderator approves them.

MOTIF uses official APIs only. Pinterest and Google Images are not scraped.

## Automated fixtures

`tests/search-quality.test.ts` covers:

- Anime
- Berserk
- Guts
- Naruto
- Cyberpunk
- BMW M4
- Minimalist architecture
- Nature wallpaper
- Japanese typography
- UI design
- Abstract art
- Gaming wallpaper
- explicit and unknown-safety exclusion;
- negative keywords and exact phrases;
- empty-result precision;
- duplicate/relevance behavior;
- provider failure isolation.

Current local result: **19 search-quality tests passed**. The full suite result
is reported in the release checklist after each production build.

## Known provider limits

Wikimedia Commons does not expose a universal visual NSFW classifier through
its API. MOTIF therefore relies on the provider's metadata plus the backend
fail-closed text screen. If a deployment requires pixel-level classification,
configure an approved moderation service before enabling that provider; do not
silently treat unknown results as safe.
