# MOTIF — API reference

Base URL: `/api`. All endpoints return JSON with either `{ data: ... }` or `{ error: { code, message, details? } }`.

Auth endpoints are handled by Auth.js at `/api/auth/*`. Public endpoints resolve a session when present but never require one; only explicitly protected routes return `401`. Admin endpoints require a session with `ADMIN` or `MODERATOR` role. All writes still require a same-origin `Origin` header.

## Conventions

- Cursor pagination: `?cursor=<opaque>&limit=1..48`. Responses include `nextCursor`.
- Multipart endpoints expect `FormData`; JSON endpoints expect `application/json`.
- Rate limits are per user (or a signed, HttpOnly `forma.anon` cookie for anonymous visitors) and returned via `X-RateLimit-*` headers. Publishing is limited to 3 guest posts / 10 minutes; uploads and tools use the shared upload bucket. The cookie contains no account data and is used only to scope limits; untrusted forwarding headers are ignored.
- Validation failures return `400 VALIDATION_ERROR` with field-level details.
- Collections are created with `{ title, description?, visibility?, isMoodboard? }`; collection items use `kind: "IMAGE" | "TEXT"` with `postId`/`imageId` or `note`.

### Access levels

- **Public:** discovery, post detail/comments reads, public collections and shared boards, profiles, tools, uploads, publishing and reports.
- **Session required:** `/api/me`, notifications, likes, saves, comments writes, follows, blocks, collection writes, saved palettes and server-side studio projects. These power optional account sync and social features.
- **Admin required:** all `/api/admin/*` routes.

Anonymous publishing and reports are attributed to a reserved, non-loginable user (`GUEST_USER_EMAIL`, default `guest@forma.local`). Guest posts must be public or unlisted, are rate-limited, and submitted uploads enter `PENDING_REVIEW` before they can appear in public feeds. Studio drafts and bookmarks for visitors are persisted in browser storage rather than server-side user records.

## Identity

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/auth/[...nextauth]` | Auth.js session, OAuth, credentials, sign-out |
| POST | `/api/auth/signup` | Create account, send verification email |
| POST | `/api/auth/verify-email` | Consume single-use verification token (24h expiry) |
| POST | `/api/auth/resend-verification` | Send a fresh verification link (3 requests / 10 minutes per email) |
| POST | `/api/auth/reset-password/request` | Send reset email |
| POST | `/api/auth/reset-password/confirm` | Set new password |
| PATCH | `/api/me` | Update profile, interests, username, appearance |

Verification links use the request origin in development and the configured `NEXT_PUBLIC_APP_URL` (or `NEXTAUTH_URL`) in production. Expired links return `410`, already-used links return `409`, and unknown links return `400`. The resend endpoint always returns `200` for unknown or already-verified accounts so it cannot enumerate users.

## Discovery

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/posts` | Feed with `tab=trending|latest|for-you`, `category`, `q`, `tag`, `cursor` |
| POST | `/api/posts` | Submit post (multipart: images, title, description, categoryId, tags, visibility); published submissions enter `PENDING_REVIEW` |
| GET | `/api/posts/:id` | Full post, images, creator, tags, palette |
| PATCH | `/api/posts/:id` | Edit own post |
| DELETE | `/api/posts/:id` | Archive/remove own post |
| GET | `/api/posts/:id/related` | Related posts by tag/category/category affinity |
| GET | `/api/search` | Unified post/creator/collection search with `type` |
| GET | `/api/categories` | Categories with counts |
| GET | `/api/tags` | Popular tags |
| GET | `/api/visuals` | Official-provider visual search with exact/phrase/category ranking, safe-search filtering, duplicate removal and attribution |
| GET | `/api/visuals/capabilities` | Configured provider and optional generation capability status |
| GET | `/api/visuals/:id/related` | Safe related visual references |

Visual search accepts `q`, `category`, `orientation`, `color`, `minWidth`,
`minHeight`, `source`, `sort`, `page`, and `perPage`. Queries support quoted
phrases and negative terms such as `anime -hentai`. Results with unknown
provider safety state are not returned.

## Social

| Method | Path | Purpose |
| --- | --- | --- |
| POST/DELETE | `/api/posts/:id/like` | Toggle like |
| POST/DELETE | `/api/posts/:id/save` | Toggle save to default collection or `collectionId` |
| GET/POST | `/api/posts/:id/comments` | List / create comments (supports `parentId`) |
| DELETE | `/api/comments/:id` | Delete own comment |
| POST/DELETE | `/api/users/:username/follow` | Toggle follow |
| GET | `/api/users/:username` | Public profile summary |
| GET | `/api/users/:username/liked` | Liked posts (respecting visibility) |
| GET | `/api/notifications` | Current user's notifications |
| PATCH | `/api/notifications/:id` | Mark read / read all with `all=true` |
| POST | `/api/reports` | Report a post or user |
| POST/DELETE | `/api/blocks` | Block/unblock a user |

## Collections

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/collections` | List own/public collections; create |
| GET/PATCH/DELETE | `/api/collections/:id` | Read, edit, delete |
| POST | `/api/collections/:id/items` | Add saved post or text note `{ postId?, note?, kind }` |
| PATCH | `/api/collections/:id/items` | Reorder `{ orderedIds: string[] }` |
| DELETE | `/api/collections/:id/items/:itemId` | Remove item |
| POST | `/api/collections/:id/cover` | Set custom cover (`imageId` or uploaded file) |
| GET | `/api/collections/shared/:token` | Public shared board |

## Creative tools

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/tools/palette` | Extract palette from uploaded image or stored `imageId` |
| POST/GET/DELETE | `/api/saved-palettes` | Save/list/delete palettes |
| POST | `/api/tools/sticker/remove-background` | Real segmentation; returns transparent PNG bytes |
| GET/POST/PATCH/DELETE | `/api/sticker-projects` | Sticker drafts |
| GET/POST/PATCH/DELETE | `/api/remix-projects` | Remix/collage drafts |
| POST | `/api/uploads` | Generic validated image upload returning Image records |

Palette extraction returns `sourcePostId` when an `imageId` belongs to a published post, so saved palettes retain their source attribution.

## Admin

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/stats` | Counts, growth, storage, engagement |
| GET | `/api/admin/users` | User list with search/role filter |
| PATCH | `/api/admin/users/:id` | Role, verified, suspend |
| GET | `/api/admin/posts` | Moderation queue with status filter |
| PATCH | `/api/admin/posts/:id` | Approve, archive, remove |
| GET/PATCH | `/api/admin/reports` | Report queue and resolution |
| GET/POST/PATCH/DELETE | `/api/admin/categories` | Category management |
| GET | `/api/admin/analytics` | Timeseries by day (posts, users, likes, views) |

## Example: feed response

```json
{
  "data": [
    {
      "id": "post_...",
      "title": "Quiet Geometry",
      "images": [{ "url": "https://...", "width": 1200, "height": 1600 }],
      "creator": { "username": "mira", "name": "Mira Sol", "avatarUrl": "..." },
      "likeCount": 42,
      "savedByViewer": false
    }
  ],
  "nextCursor": "eyJjcmVhdGVkQXQiOi..."
}
```
