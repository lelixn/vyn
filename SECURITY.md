# Security policy

## Supported versions

Only the latest `main` branch and the most recent published release receive
security fixes while the project is being prepared for its first public
release.

## Reporting a vulnerability

Do not open a public issue for a vulnerability. Use the
[GitHub Security Advisory form](https://github.com/lelixn/vyn/security/advisories/new).
Include:

- a concise description and impact;
- affected route, component, or dependency;
- reproducible steps or a minimal proof of concept;
- suggested mitigation, if known.

Do not include real API keys, passwords, database URLs, uploaded private media,
or personal data. We will acknowledge reports, investigate, and coordinate a
fix and disclosure timeline.

## Security boundaries

- Secrets belong in deployment secret stores, never in source control.
- API writes require same-origin checks, validation, authorization, and rate
  limits.
- Public visual search only returns provider results that pass backend safety
  screening.
- New community uploads remain pending until moderation approval.
- Provider attribution and license metadata must remain attached to imported
  assets.
