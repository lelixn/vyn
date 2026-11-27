# Changelog

All notable changes to MOTIF will be documented here.

## Unreleased

### Added

- Unified provider search relevance scoring with exact, phrase, category, tag,
  title, description, semantic, source-quality, and engagement signals.
- Query expansion for anime, Berserk, Naruto, cyberpunk, automotive, design,
  typography, nature, abstract, and gaming intents.
- Negative keyword filtering, cross-provider duplicate detection, and
  fail-closed provider safety screening.
- General-audience metadata filtering and `PENDING_REVIEW` moderation status
  for new community uploads.
- Search-quality fixtures covering the required product queries.
- Open-source contribution, security, conduct, issue, PR, and CI documents.

### Changed

- Cached visual results are re-ranked instead of being returned by fetch time.
- Explicit or unknown-safety cached assets are excluded from fallback results.
- Production authentication now requires a 32-character `NEXTAUTH_SECRET`.
- ONNX Runtime is pinned explicitly and optional CUDA downloads are skipped so
  clean Linux installs use the bundled CPU background-removal provider.
- Sharp is unified across the image pipeline to avoid loading incompatible
  native libvips copies and to remove the vulnerable nested sharp package.
