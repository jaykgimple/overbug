# Security

## Reporting a vulnerability

Do **not** open a public issue for a security vulnerability. Report it privately
to the maintainers via the repository's private security advisory
(**Security → Report a vulnerability**). You'll get a response and, if confirmed,
a coordinated fix + advisory.

## Trust model

Overbug is an **embeddable feedback widget + self-hosted receiver** that ships to *other people's
browsers*. Three things matter:

1. **The library is read-only.** `@overbug/core` and `@overbug/capture` never
   write to the DOM, never call `eval`/`innerHTML`/`querySelector` on captured
   values, and make no network calls. The only network surface is
   `@overbug/widget`, which POSTs the report to an endpoint *the embedder
   configures*.

2. **Everything captured is untrusted.** `ElementFingerprint` fields, the DOM
   `snapshot`, console args, and `page.url` are attacker-influenceable data.
   Treat them as plain text; escape before rendering, never interpolate into
   `innerHTML`. The `snapshot` is *redacted* (scripts, `javascript:` URLs, inline
   handlers removed) but is **not** a strict sanitizer.

3. **Tokens are redacted before capture.** `page.url` and `referrer` have
   `token`/`access_token`/session-style query params redacted so credentials
   don't leak into bug reports.

## What every commit runs

- `pnpm typecheck`, `pnpm test`, `pnpm build`
- `pnpm audit` (zero known vulnerabilities required)

## Security loop (per release)

Every release is preceded by a **security loop**: a fan-out of security agents
auditing the codebase against OWASP ASVS v4 L2, the API Security Top 10, and the
Web Top 10 (XSS, prototype pollution, CSRF, CORS, BOLA/BFLA, mass assignment,
rate limiting, crypto, sensitive-data exposure, security headers). Findings are
closed by a builder and the agents re-run until every one reports PASS. The
automated gate (`pnpm audit` + typecheck + test + build) is enforced by
`./scripts/release.sh`; the agent-driven audit is run by the maintainer before
releasing.

## Zero runtime dependencies

All packages ship with zero runtime dependencies (build/test tooling is
`devDependencies` only). `@overbug/server` uses Node stdlib exclusively.

## Receiver security

`@overbug/server` is a self-hosted Node receiver. When you expose it, gate it:

- `OVERBUG_ADMIN_TOKEN` protects the read/triage/reply endpoints and the `/admin`
  console.
- `OVERBUG_TOKEN` optionally gates `POST /api/reports`.
- `OVERBUG_RATE_LIMIT` caps submits per IP per minute.
- The admin console is client-rendered and escapes every payload field before
  display; report data is never interpolated into server HTML.

Put it behind your reverse proxy (HTTPS + your own auth) for anything public.

### Shared-token model (`/api/mine` is best-effort, not per-user auth)

Overbug has **no user store**: `userId` is *self-asserted* by the widget (it is
stored on the report and echoed back by the client on reply/read requests).
`OVERBUG_TOKEN` is a single **site-wide anti-abuse** secret. It proves "this
request came from a host with the shared token", nothing more. It is **not**
per-user authentication. Consequences to plan around:

- `GET /api/mine?userId=...` returns any user's threads to anyone who can pass
  the shared token check (or anyone at all, when `OVERBUG_TOKEN` is unset). Its
  IDOR is inherent: the server has no account table to check the caller
  against.
- Reply attribution for reporters also trusts the same self-asserted `userId`
  matched against the one stored on the report.

If your host needs true per-user privacy (one user must not read another's
threads), **implement your own per-user auth and issue per-user tokens** in
front of the receiver. The built-in token is anti-abuse only, not access
control.
