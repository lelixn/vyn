# Contributing to MOTIF

Thank you for helping make MOTIF a safer, more useful visual discovery and
creative production tool.

## Local setup

1. Install Node.js 20.19+ and Docker Desktop.
2. Copy `.env.example` to `.env`, set `POSTGRES_PASSWORD`, and replace
   `SET_LOCAL_PASSWORD` in `DATABASE_URL` and `DIRECT_URL`.
3. Start PostgreSQL and Mailpit:

   ```powershell
   docker compose up -d postgres mailpit
   ```

4. Install dependencies and prepare the database:

   ```powershell
   npm ci
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   npm run dev
   ```

Core discovery, the Canvas, and the studios work without private provider
credentials. Optional providers and their attribution rules are documented in
`.env.example`.

## Before opening a pull request

```powershell
npm run typecheck
npm test
npm run lint
npm run build
```

## Standards

- Keep API, service, provider, storage, and UI responsibilities separated.
- Validate all external input with Zod and enforce authorization server-side.
- Never bypass the backend content-safety gate.
- Preserve provider attribution and license links.
- Do not scrape Pinterest, Google Images, or any source without an authorized
  API or license.
- Add focused tests for search ranking, safety, permissions, and migrations.
- Do not commit `.env`, credentials, generated build output, uploads, or tokens.

## Branches and pull requests

Use `feature/<short-name>`, `fix/<short-name>`, `search/<short-name>`, or
`docs/<short-name>`. Keep pull requests focused, explain user impact, include
test evidence, and call out migrations or environment changes. Maintainers
review security, accessibility, attribution, and mobile behavior before merge.

Good first issues and help-wanted work should be self-contained and avoid
requiring paid API credentials.

## Search-quality changes

Search behavior is covered by `tests/search-quality.test.ts`. New ranking or
provider work should include fixtures for exact matches, category mismatch,
negative keywords, duplicates, unsafe metadata, and provider failure.

## Discussions

Use GitHub Discussions for questions, design proposals, provider policy
questions, and contributor introductions. Use issues for reproducible bugs and
scoped feature requests. Never disclose security vulnerabilities in a public
discussion.
