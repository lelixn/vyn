# Production-readiness report

**Assessment date:** 2026-11-27
**Status:** Release candidate; deployment intentionally blocked pending owner
approval and infrastructure decisions.

## Completed checks

| Area | Result |
| --- | --- |
| TypeScript | Passed with `npm run typecheck` |
| Unit/API/UI tests | Passed: 65 tests across 10 files |
| Search fixtures | Passed: 19 relevance/safety/provider tests |
| ESLint | Passed with no warnings or errors |
| Production build | Passed with `npm run build` |
| Prisma migrations | Applied; `npx prisma migrate status` reports the database up to date |
| Secret scan | No high-confidence key/private-key patterns outside ignored `.env` |
| API boundaries | Guarded routes, exact-origin write checks, validation, RBAC, rate limits |
| Upload boundary | Magic-byte validation, size/dimension limits, image processing, blocked text gate |
| Public safety | Unknown provider safety states and blocked metadata are rejected |
| Moderation | New published submissions enter `PENDING_REVIEW`; admin approval is explicit |
| Live search smoke | Required queries returned relevant Wikimedia results without explicit metadata |

## Search smoke results

The live `/api/visuals` checks covered Anime, Berserk, Guts, Naruto, Cyberpunk,
BMW M4, minimalist architecture, nature wallpaper, Japanese typography, UI
design, abstract art, and gaming wallpaper. Non-empty queries did not fall back
to unrelated popular results. Explicit `hentai` and `nude` queries returned no
items, and negative terms were honored.

Openverse was intermittently unavailable during the smoke test (timeouts/403);
the provider error was isolated and Wikimedia/community results still returned.
This is an upstream availability issue, not a reason to silently bypass safety
or attribution checks.

## Security controls delivered

- Production requires a 32-character `NEXTAUTH_SECRET`.
- Mutating guarded API requests require an exact configured `Origin`; missing or
  foreign origins are rejected.
- Privileged API requests re-check the current database role and suspension state
  instead of trusting a stale role claim alone.
- Credentials attempts are rate-limited per normalized email.
- Email recipients are validated, line-break injection is rejected, and
  Nodemailer file/URL access is disabled.
- Local media keys are normalized and confined to the configured storage root.
- User uploads are held for moderation; public feed, post detail, related posts,
  and provider paths apply server-side safety checks.
- Provider access is limited to official Wikimedia, Openverse, Unsplash, Pexels,
  and MOTIF community APIs. Pinterest and Google Images are not scraped.

## Remaining blockers and decisions

1. **Deployment:** no hosting provider, domain, managed database, object
   storage, SMTP service, or production secrets have been approved. The
   deployment workflow only validates a release handoff and does not deploy.
2. **Pixel moderation:** metadata/text screening is conservative, but there is
   no automated image-pixel classifier. Keep manual review enabled or configure
   an approved moderation service before treating uploads as automatically
   publishable.
3. **Dependency audit:** `npm audit --omit=dev --audit-level=high` currently
   reports 8 advisories (7 high, 1 moderate). The remaining paths are Prisma 6
   build tooling, NextAuth v4's Nodemailer 7 peer dependency, and the
   unpatched nested zod dependency of `@imgly/background-removal-node`.
   `sharp` is unified on the current 0.35.5 release through a compatible
   override. Lodash and PostCSS were also upgraded through compatible
   overrides. Do not run `npm audit fix --force` without a planned
   Prisma/NextAuth upgrade and regression pass.
4. **Provider availability:** Openverse may need credentials, quota review, or
   a timeout policy before production traffic. Fail-closed filtering must
   remain in place.

## Release sequence after deployment approval

1. Set production environment values and verify S3/CDN, SMTP, OAuth, backups,
   monitoring, WAF, and manual moderation ownership.
2. Run `npm ci`, `npm run db:deploy`, `npm run typecheck`, `npm test`,
   `npm run lint`, and `npm run build` in CI.
3. Run the live search/safety smoke suite against staging and capture approved
   screenshots with attribution/licence notes.
4. Obtain deployment approval, configure a hosting-specific action, and deploy
   separately from this repository publication.
