# MOTIF — Implementation checklist

## Phase 1 — Foundation

- [x] Architecture, schema, API, design system documentation
- [x] Next.js + TypeScript strict + Tailwind + motion + Zustand scaffold
- [x] Prisma schema, migrations, seed
- [x] Credentials + Google OAuth, verification (CSPRNG tokens, 24h expiry, single-use), reset, JWT sessions, RBAC
- [x] Verification resend with per-email rate limiting and dev/production link handling
- [x] Design tokens and reusable primitives
- [x] App shell, header, footer, theme toggle, command search
- [x] Profile pages, editable profile and interest selection

## Phase 2 — Discovery

- [x] Upload pipeline (validation, storage, thumbnails, Image rows)
- [x] Publish post flow with tags, categories, visibility, attribution and pending-review moderation
- [x] Explore masonry, infinite scroll, filters and feed tabs
- [x] Search (full text, tag, category, creators, collections)
- [x] Global provider discovery (`/discover`) with Wikimedia Commons, Openverse, optional Unsplash/Pexels and community adapters
- [x] Unified visual cache, provider status/failure handling, exact/phrase/category-aware relevance, negative keywords, safety screening, duplicate removal, orientation/color/resolution/source filters, related visuals, history, local saves and Canvas import
- [x] Post detail, related content and view counting
- [x] Likes, saves, comments and replies

## Phase 3 — Organization

- [x] Collections CRUD, moodboard board, drag reorder and notes
- [x] Cover images, share tokens and public boards
- [x] Follows and activity notifications
- [x] Reports and blocks

## Phase 4 — Creative tools

- [x] Design extractor (k-means palette, HEX/RGB, copy, gradients, download, save)
- [x] Sticker Studio (real segmentation, border/shadow/text/crop/rotate, PNG export, packs)
- [x] Remix Lab (Konva canvas, layers, text/shapes, wallpaper/social export, drafts)
- [x] MOTIF Canvas (large Konva workspace, drag/drop, uploads, multi-select, snapping/guides, templates, boards, composition assistant, device preview and PNG/JPEG/PDF export)
- [x] Guest-local and account-synced Canvas boards, project JSON import/export and shared read-only Canvas links

## Phase 5 — Production

- [x] Admin dashboard (users, moderation, reports, categories, analytics, RBAC)
- [x] Rate limiting, origin checks, security headers and input validation
- [x] SEO metadata, sitemap and robots
- [x] Tests (unit, API guard and component)
- [x] Docker Compose, env examples and deployment guide
- [x] README and API docs

## Verification completed

- `npx prisma migrate deploy` applied all four checked-in migrations to PostgreSQL; `npx prisma migrate status` reports the database up to date.
- `npm run db:seed` created 15 categories, 5 creators and 30 posts.
- `npm run typecheck`, `npm run lint`, `npm test` (65/65) and `npm run build` pass.
- Auth smoke tests covered signup, unverified-login rejection, token verification and reuse rejection, resend rotation and rate limiting, expired-token rejection, session creation, protected-route redirects, existing seeded accounts and the custom auth error page.
- Public pages and APIs returned 200: `/`, `/explore`, `/api/posts`, `/api/categories`, `/api/search`, `/api/posts/:id`, `/api/users/:username`, all three studios, collection detail and post detail.
- Authenticated smoke tests with the seeded admin account covered sign-in, profile read, post upload with local storage and thumbnails, palette extraction by upload and stored `imageId`, palette save, likes, saves, comments, follows, collection create/item add, reports, and remix/sticker project saves.
- Admin API smoke test returned platform stats for the seeded dataset.
- Production smoke checks returned 200 for `/discover`, `/studio/canvas`, `/api/visuals/capabilities` and the required `/api/visuals` relevance queries; explicit/negative safety queries returned no items and an invalid shared Canvas token correctly returned 404.

## Notes

- Background removal uses real local ONNX segmentation or the remove.bg API only. If neither can run, the endpoint returns `503 PROVIDER_UNAVAILABLE`; no simulated alpha is produced.
- MinIO is an optional Docker profile because local disk storage works without it. Production should use S3-compatible storage or Cloudinary.
- No critical feature is a static mock; every write goes through a validated API and persisted state.
- Secrets exist only in server environment variables. Replace the development `NEXTAUTH_SECRET` before deployment. See `docs/PRODUCTION_READINESS.md` for dependency, provider, moderation, GitHub and hosting gates.
