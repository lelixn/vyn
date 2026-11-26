# MOTIF — Architecture

MOTIF is a visual discovery and creative production platform. The product follows a single loop:

**Discover → Save → Organize → Create → Remix → Share**

The application is a single Next.js App Router deployment with a deliberately separated service layer. UI code never talks directly to Prisma, storage, or third-party APIs; it calls typed API routes, which call services. This keeps the deployment simple while preserving clean boundaries.

## 1. System shape

```text
Browser / PWA
  ├─ React Server Components (SEO-first pages, initial data)
  ├─ Client islands (masonry, canvas studios, optimistic interactions)
  └─ Zustand (ephemeral UI state only)
        ↓ HTTP + JSON / multipart
Next.js API layer (src/app/api)
  ├─ zod request validation
  ├─ session + RBAC guards
  ├─ rate limiting + origin/CSRF checks
  └─ service calls
        ↓
Services (src/lib/services)
  ├─ post-service, collection-service, social-service
  ├─ search-service, visual relevance and provider safety
  ├─ upload-service, palette-service, sticker-service, remix-service
  └─ admin-service, notification-service
        ↓
Prisma → PostgreSQL 15+
        ↓
Storage provider (S3-compatible by default; local disk for development)
        ↓
Background removal provider (@imgly local ONNX model or remove.bg API)
```

## 2. Application modules

| Module | Responsibility | Key files |
| --- | --- | --- |
| Identity | Credentials + Google OAuth, verification, password reset, sessions, RBAC | `src/lib/auth.ts`, `src/app/api/auth/*` |
| Discovery | Feed, search, filters, categories, related content, trending | `src/lib/services/search-service.ts`, `src/lib/recommendations/engine.ts` |
| Publishing | Upload validation, derivatives, post lifecycle, tags | `src/lib/services/upload-service.ts`, `post-service.ts` |
| Organization | Collections, moodboards, ordering, notes, sharing | `collection-service.ts` |
| Social | Likes, saves, comments, follows, blocks, reports, notifications | `social-service.ts`, `notification-service.ts` |
| Creative tools | Palette extraction, sticker background removal, collage editor | `src/lib/services/*tool*` |
| Admin | Moderation, reports, users, categories, analytics | `admin-service.ts` |
| Design system | Tokens, primitives, motion, theme | `src/components/ui`, `src/app/globals.css` |

## 3. Data flow decisions

- **Server components fetch first paint data** for landing, explore, post, profile and collection pages so content is crawlable and fast.
- **Client components handle interaction**: infinite scroll, optimistic likes/saves, filters, drag-and-drop, canvas editing.
- **Images are never proxied through Next.js** in production. Storage returns CDN URLs; thumbnails are generated at upload time with `sharp`.
- **Uploads are validated twice**: browser hints and server magic-byte inspection. The server is authoritative.
- **Background removal is a real integration**: local ONNX segmentation through `@imgly/background-removal-node`, or the remove.bg HTTP API when configured. If neither is available the endpoint returns `503`, never a fake transparent image.
- **Recommendations are modular**: the current engine is transparent weighted scoring over saved posts, followed creators, category preferences, recent interactions and tag affinity. A future ML ranker can implement the same `RecommendationProvider` interface.
- **Visual search is precision-first**: exact titles and phrases, primary token coverage, category/tag/description matches, semantic concept overlap, source quality, and engagement are ranked centrally. Unknown-safety provider assets are rejected, and provider failures are isolated with `Promise.allSettled`.
- **Publishing is moderation-first**: new uploads are validated for magic bytes and blocked metadata, then held in `PENDING_REVIEW` until an administrator approves them. Public feed and related-result paths apply a second backend safety screen.
- **Palette extraction** uses `sharp` to downsample pixels then a k-means quantizer. It runs server-side on trusted stored images.

## 4. Request lifecycle

1. `middleware.ts` applies security headers, bot-safe rate-limit identity and route protection hints.
2. API route parses body with `zod`; multipart uploads use strict MIME/magic/size checks.
3. `withApiGuard` resolves the session, checks role and applies a token-bucket rate limit.
4. Service performs database/storage work inside explicit transactions where needed.
5. Response uses a consistent `{ data }` or `{ error: { code, message, details } }` envelope.
6. Errors are logged with request id via `pino`; user-facing messages never contain stack traces or SQL.

## 5. Authentication model

- Auth.js (NextAuth v4) with JWT sessions and secure, `httpOnly`, `SameSite=Lax` cookies (Strict in production where OAuth callback allows it).
- Credentials provider verifies Argon2id hashes and requires verified email.
- Google OAuth provider is enabled when `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` exist.
- Email verification and password reset use single-use hashed tokens stored in `VerificationToken`.
- Role is embedded in the JWT and re-checked server-side on every privileged request; role changes invalidate sessions naturally as tokens expire.

## 6. Storage model

`StorageProvider` interface:

```ts
putObject(key, bytes, contentType): Promise<{ url, key }>
deleteObject(key): Promise<void>
getSignedUploadUrl(key, contentType): Promise<{ url, fields }>
```

Providers:
- `s3` — S3-compatible (AWS S3, R2, MinIO) with server-side encryption headers.
- `cloudinary` — signed direct uploads plus server-side asset cleanup.
- `local` — development only, writes to `.storage`, served through a guarded route.

Every upload creates an `Image` row with dimensions, format, byte size, storage key and generated thumbnail (max 640px WebP).

## 7. Caching and performance

- Feed cursor pagination (keyset by `createdAt` + id), no OFFSET scans.
- GIN indexes on search vectors and trigram title fallback; VisualAsset metadata is cached with provider safety state and a GIN search vector.
- Composite indexes for every hot relation (`Post.creatorId+status+createdAt`, likes, follows, collection items).
- `next/image` with width hints and lazy loading; masonry uses CSS columns to avoid layout thrash.
- Canvas tools load `konva` dynamically and only on studio routes.
- Static marketing content is statically rendered; personalized data uses `no-store`.

## 8. Deployment topology

- One Next.js Node runtime (or serverless functions) behind a CDN.
- PostgreSQL managed instance with backups and PgBouncer-compatible pooling.
- S3-compatible bucket with public CDN or signed read URLs.
- SMTP provider for account emails.
- Optional Redis-compatible store for distributed rate limits; in-memory bucket is the single-instance fallback.

## 9. Non-goals for v1

- Real-time chat.
- ML-generated recommendations (interface exists, transparent engine ships).
- Video posts.
- Multi-tenant organizations.
