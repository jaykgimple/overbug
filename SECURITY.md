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
