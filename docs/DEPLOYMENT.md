# VYN Deployment Guide

VYN runs on Node 20.19+ with a PostgreSQL database and an S3-compatible object store. The local storage and mail adapters are for development only.

## 1. Production checklist

- [ ] PostgreSQL 16 database created, TLS enabled where available
- [ ] `DATABASE_URL` set to the pooled connection string
- [ ] `DIRECT_URL` set for migrations if the provider requires it
- [ ] `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` set to the exact public origin
- [ ] `NEXTAUTH_SECRET` generated with `openssl rand -base64 32`
- [ ] Google OAuth callback configured as `{NEXTAUTH_URL}/api/auth/callback/google`
- [ ] SMTP provider configured so verification and password-reset emails can be delivered
- [ ] `STORAGE_DRIVER=s3` with bucket, region, access key and secret
- [ ] Bucket CORS allows the app origin for direct browser access if objects are public
- [ ] `BACKGROUND_REMOVAL_PROVIDER=removebg` with a real API key, or local model cache sized appropriately
- [ ] CPU-only ONNX Runtime install is enabled by the checked-in `.npmrc`; do not enable CUDA unless the hosting image provides a supported GPU runtime
- [ ] Domain-level rate limiting / WAF in front of the app
- [ ] Moderation owner and review process confirmed; new uploads remain `PENDING_REVIEW`
- [ ] Pixel-level image moderation configured if automated visual screening is required
- [ ] Backups configured for PostgreSQL
- [ ] Error monitoring configured (the structured logger writes JSON to stdout)
- [ ] Load balancer health check configured for `GET /api/health` and expects `200`
       only when the application can reach PostgreSQL

On Vercel Hobby, the app automatically limits uploads to 4 MiB to stay below
the platform's default function request-body limit. The full 12 MiB application
limit is used elsewhere, or when Vercel's larger Node.js request-body setting
is explicitly enabled on a supported plan. Account email delivery and
background removal are optional launch integrations, but their user-facing
flows remain unavailable until SMTP and a segmentation provider are configured.

## 2. Build and migrate

```bash
npm ci
npm run db:deploy
npm run build
npm start
```

On platforms that generate Prisma Client during build, `npm run build` already calls `prisma generate`.

## 3. Reverse proxy headers

The app derives anonymous API limits from a signed HttpOnly cookie and does not
trust user-supplied forwarding headers as identity. Use a trusted reverse proxy
or WAF for IP-level abuse controls, and configure the public origin so secure
cookies and exact-origin write checks work.

## 4. Storage

### S3-compatible

Set:

```env
STORAGE_DRIVER=s3
S3_BUCKET=vyn-media
S3_REGION=auto
S3_ENDPOINT=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_PUBLIC_URL=
```

Leave `S3_ENDPOINT` empty for AWS S3. Set it for R2, MinIO or another S3-compatible provider. `S3_PUBLIC_URL` should be a CDN domain if one is in front of the bucket.

### Cloudinary

Set:

```env
STORAGE_DRIVER=cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Image processing is done before upload with `sharp`; Cloudinary is only the object store.

## 5. Background removal

The local `@imgly/background-removal-node` provider downloads ONNX models on first use. In a serverless environment, either:

- use `remove.bg` via API key, or
- bundle the model cache into the deployment image and set a writable cache directory.

Never mark background removal as successful when the provider fails. The API returns `503 PROVIDER_UNAVAILABLE`; the UI shows that error.

## 6. Database migrations

For Neon and other providers with pooled connections, `DATABASE_URL` is used by
the application and `DIRECT_URL` is used by Prisma CLI migrations through the
datasource `directUrl` setting. Keep both values on the same database and use
TLS (`sslmode=require`).

Development:

```bash
npm run db:migrate -- --name change_description
```

Production:

```bash
npm run db:deploy
```

The initial migration contains full-text search columns, GIN/trigram indexes and PostgreSQL triggers that maintain like/save/comment/reply/follow counters. Do not replace it with a plain generated migration.

## 7. Observability

- Every API response carries `x-request-id`.
- Server errors are logged as structured JSON with request context.
- Health checks can target `/robots.txt` or a lightweight public page. A database-backed health endpoint can be added behind your monitoring domain.

## 8. Security notes

- Never commit `.env` with production secrets.
- Rotate `NEXTAUTH_SECRET` when rotating sessions.
- Keep `STORAGE_DRIVER=local` out of production.
- The local media route validates object keys and resolves them inside the configured upload directory.
- Admin routes use server-side role checks; middleware only protects pages, not APIs.
- Provider results with unknown safety state are rejected; provider metadata is screened again on the server.
