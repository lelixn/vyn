# VYN

**Discover. Collect. Create.** VYN is a production-oriented visual discovery and creative production platform for designers, artists, photographers, architects and everyday inspiration seekers.

It is not a Pinterest clone. The product is an editorial visual atlas with three original creative studios: **Sticker Studio** (real background segmentation), **Design Extractor** (real k-means palette extraction) and **Remix Lab** (a real Konva canvas editor).

## Core loop

**Discover → Save → Organize → Create → Remix → Share**

## Open access

VYN is usable without an account. Visitors can explore, search, read posts and public moodboards, use all three studios, upload source images, submit work for safety review, report content and keep temporary palettes, drafts and bookmarks in browser storage. Signing in is optional and adds account sync, likes, comments, follows, notifications and private collections. Admin routes, account settings and per-user APIs still require a session; anonymous publishing and reports use a reserved non-loginable identity with validation, abuse limits and moderator review.

## What is implemented

- Landing page, explore feed, search, categories, post detail, publishing, profiles
- Global visual discovery at `/discover` across normalized Wikimedia Commons, Openverse, optional Unsplash/Pexels and VYN community providers, with exact/phrase/category-aware relevance ranking, semantic tie-breakers, negative keywords, duplicate detection, backend safety screening, cached metadata, filters, attribution, related results, local saves, history and multi-select Canvas import
- Collections and moodboards with drag-and-drop ordering, notes, visibility and share links
- VYN Canvas at `/studio/canvas`: guest-local or account-synced boards, drag/drop assets, uploads, layers, multi-select, transforms, snapping, templates, composition assistant, device previews, project JSON, PNG/JPEG/PDF export and share links at `/canvas/[token]`
- Likes, saves, comments, follows, notifications, reports, blocks and a pending-review moderation queue for new uploads
- Credentials + Google OAuth, email verification, password reset, JWT sessions, RBAC
- S3-compatible / Cloudinary / local storage adapters with server-side validation and thumbnails
- Transparent weighted recommendation engine behind a swappable provider interface
- PostgreSQL schema with migrations, full-text search, indexes and seed data
- Admin console for users, posts, reports, categories and analytics
- Security headers, rate limiting, origin checks, input validation, secure cookies
- Unit and API tests, SEO metadata, sitemap and robots

See [`docs/IMPLEMENTATION_CHECKLIST.md`](docs/IMPLEMENTATION_CHECKLIST.md) for the detailed build status.
The release gates and known dependency/infrastructure blockers are tracked in
[`docs/PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md).

## Architecture

Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) first. Then:

- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)
- [`docs/API.md`](docs/API.md)
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

## Local development

### 1. Prerequisites

- Node.js 20.19+ (Node 24 recommended)
- Docker Desktop (for PostgreSQL and Mailpit; MinIO is optional)
- npm 10+

### 2. Configure environment

```powershell
Copy-Item .env.example .env
```

Set `POSTGRES_PASSWORD` and replace `SET_LOCAL_PASSWORD` in `DATABASE_URL` and
`DIRECT_URL` in your ignored `.env`. Set a real `NEXTAUTH_SECRET` before
deploying. The checked-in Docker override exposes PostgreSQL on `5433`; remove
the override or use port `5432` if that is the port you choose.

### 3. Start infrastructure

```powershell
docker compose up -d postgres mailpit
```

MinIO is optional because local disk storage works without it. Set
`MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD` before running the S3 profile:

```powershell
docker compose --profile s3 up -d minio
```

### 4. Install and prepare the database

```powershell
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

### Seed accounts

The seed creates local-only accounts for development. Set `SEED_DEMO_PASSWORD`
in your ignored `.env` if you need deterministic credentials; otherwise the
seed generates and prints a one-time password for the local seed run. Never
reuse development credentials in a deployed environment.

Seed references use Unsplash URLs with attribution on each post.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Prisma generate + production build |
| `npm start` | Production server |
| `npm run typecheck` | Strict TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit/API tests |
| `npm run db:migrate` | Create/apply development migrations |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Idempotent seed data |

## Environment groups

| Group | Variables |
| --- | --- |
| Core | `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET` |
| OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Mail | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` |
| Storage | `STORAGE_DRIVER`, `S3_*` or `CLOUDINARY_*` |
| Stickers | `BACKGROUND_REMOVAL_PROVIDER`, `REMOVEBG_API_KEY` |
| Visual discovery | `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY`, `OPENVERSE_CLIENT_ID`, `OPENVERSE_CLIENT_SECRET`, `VISUAL_PROVIDER_TIMEOUT_MS` |
| Canvas generation | `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL` |
| Guest identity | `GUEST_USER_EMAIL` (optional; reserved anonymous publishing identity) |
| Seed | `SEED_DEMO_PASSWORD` (local development only) |

Client code never imports server environment values. `src/lib/env.ts` is server-only.

### Compatibility identifiers

Existing installations retain legacy names for signed cookies, browser-storage
prefixes, canvas drag-and-drop MIME types, Canvas project formats, database
trigger functions and storage folders. These identifiers are internal and remain
unchanged so existing sessions, saved work and stored media continue to work;
they are not part of the VYN interface.

### Visual discovery and Canvas

Wikimedia Commons, the VYN community provider and the deterministic Canvas composition assistant are available without provider keys. Unsplash and Pexels are enabled only when their server-side keys are configured; Openverse credentials are optional and provider failures are isolated from the unified result set. Original image generation is hidden unless `OPENAI_API_KEY` is present.

Guests keep boards, saved references, search history and drafts in browser storage. Signed-in users can sync boards through `/api/canvas/boards`. Canvas exports are generated in the browser; uploaded thumbnails and generated images use the configured storage adapter.

## Background removal

VYN does **not** simulate background removal. Two real providers are supported:

1. `@imgly/background-removal-node` — local ONNX segmentation. Model assets are downloaded and cached by the library on first use. Default in development.
2. remove.bg API — set `BACKGROUND_REMOVAL_PROVIDER=removebg` and `REMOVEBG_API_KEY`.

When neither provider can run, the endpoint returns `503 PROVIDER_UNAVAILABLE`. The UI surfaces that error rather than faking a result.
The repository pins the ONNX Runtime Node binding and sets its documented
CUDA-install skip flag in `.npmrc`; CI and production use the bundled CPU
provider, so no CUDA toolkit or GPU runtime is required.

## Design system

See [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md). Tokens are CSS variables in `src/app/globals.css`; reusable primitives live in `src/components/ui`.

## Search quality and safety

VYN never uses Pinterest or Google scraping. Provider adapters use official
APIs, preserve attribution, apply provider safe-search controls where
available, and fail closed when a result has unknown safety status. Exact title
and phrase matches outrank semantic expansion; unrelated results are not added
just to fill a grid. New uploads are held for moderation before entering
public feeds, and visitors can report published content.

The required query fixtures live in `tests/search-quality.test.ts`. The search
implementation and its current evaluation are documented in
[`docs/SEARCH_QUALITY.md`](docs/SEARCH_QUALITY.md).

## Screenshots

The repository intentionally does not include unlicensed provider images or
generated screenshots. Capture `/discover`, `/studio/canvas`, and the three
creative studios from your approved deployment and add them under
`docs/screenshots/` with source/licence notes before the first public release.

## Testing

```powershell
npm run typecheck
npm test
npm run lint
npm run build
```

## Production notes

- Use a managed PostgreSQL with `DATABASE_URL` and a pooled `DIRECT_URL` if required by your provider.
- Use S3-compatible storage or Cloudinary in production; the local disk adapter is development-only.
- Set `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to the public origin so origin/CSRF checks work.
- Run `npm run db:deploy` on release, never `db:push`.

## Open source

See [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md),
and [`SECURITY.md`](SECURITY.md). GitHub Discussions should be used for
questions and proposals; public issues are for reproducible bugs and scoped
feature requests. The included GitHub Actions CI validates migrations,
type-checking, tests, lint, and production builds. The deployment workflow is
deliberately a release-check handoff until the owner confirms the hosting
provider and secret configuration.

## License

MIT. See [`LICENSE`](LICENSE).
