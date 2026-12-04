# Overbug — known gaps (documentation + implementation)

Curated live inventory of gaps, triaged. Each entry: what is wrong, why it
matters, and the fix. Kept up to date as the maintenance loop closes items.

## Status (updated for the 0.1.1 fixes)

Closed: **G2** (IIFE published via GitHub Release + jsDelivr URL), **G3**
(README install is honest), **G4** (annotate wired into the QC flow), **G6**
(server auth + rate limit), **G8** (`data-testid` guidance added), **G10**
(`screenshotNote` explains a null screenshot).

Open: **G1** (npm publish - blocked on the account wall), **G5** (selector
heuristic - guidance shipped, the skip-utility-noise heuristic is not), **G7**
(per-package API reference), **G9** (release automation - CHANGELOG added,
semantic-release still pending npm).

## Distribution (blocks real adoption)

### G1. `workspace:*` deps make packages non-installable externally
- **What:** `@overbug/widget` and `@overbug/react` depend on siblings via
  `workspace:*`, which only resolves inside the monorepo. An external org running
  `npm install @overbug/core` (or `git+...#subdirectory=packages/...`) fails to
  resolve the sibling packages.
- **Why it matters:** the README's "Install" section promises `npm install
  @overbug/core`, but it does not work today. Only the pre-built IIFE bundle is
  externally usable.
- **Fix:** publish all six packages to npmjs (blocked on an npm account, see
  below), or rework deps to published version ranges. Until then, document the
  IIFE script-tag path as the official install.

### G2. The IIFE bundle is not published anywhere
- **What:** `@overbug/widget`'s `dist/index.global.js` has no CDN, npm, or
  GitHub Releases endpoint. README uses a `cdn.example` placeholder.
- **Why it matters:** an adopter must vendor the file by hand (as the Bookbrary
  integration did), which is neither documented nor ergonomic.
- **Fix:** publish to npm + jsDelivr/unpkg, or attach the built bundle to GitHub
  Releases for a stable URL.

### G3. Docs claim `npm install @overbug/core` while it is unpublished
- **What:** README "Install" shows `npm install @overbug/core` + `pnpm add
  @overbug/core` with no caveat.
- **Fix:** either publish (G1) or replace the section with the git/IIFE path and
  a clear "not yet on npm" note.

## Implementation

### G4. `annotate` is a stub — never wired into the widget
- **What:** `config.annotate` (default `true`) and the `annotations: Stroke[]`
  payload field exist, and `@overbug/annotate` ships a working `createAnnotator`,
  but `report.ts` hardcodes `annotations: []`. The widget never opens an
  annotation step for the QC flow.
- **Why it matters:** the flagship "select, annotate, submit" flow is incomplete;
  users can capture but not annotate.
- **Fix:** wire `createAnnotator` over the captured screenshot in `widget.ts`
  when `cfg.annotate` is set, and serialize the strokes into `annotations`.

### G5. Selector fallback degrades on elements without id/test-id
- **What:** when a tapped element lacks `id`/`data-testid`/`data-test`, `cssPath`
  falls back to class-based `:nth-of-type`, which picks up utility classes (e.g.
  Tailwind `bg-white`, `max-w-6xl`) that are fragile.
- **Why it matters:** Bookbrary's logo link resolved to
  `body.bg-white > div.relative:nth-of-type(1) > nav.sticky > ...`, which breaks
  on the next layout tweak.
- **Fix:** (a) add `data-testid` adoption guidance to the README (the lib already
  prefers these anchors), and (b) consider a heuristic that skips utility-class
  noise when building the fallback selector.

### G6. `@overbug/server` has no auth or rate limiting
- **What:** the admin `GET /` lists all reports unauthenticated; `POST` is
  unthrottled; CORS defaults to `*`.
- **Why it matters:** a self-hosted receiver that publishes every report to
  anyone who can reach the port.
- **Fix:** add an optional shared-secret/bearer auth (both for posting and admin
  viewing) and a simple in-memory rate limit; document CORS tightening.

## Documentation

### G7. No per-package API reference
- **What:** `.d.ts` types exist, but there is no generated API reference beyond
  the README summary.
- **Fix:** add TypeDoc (or equivalent) output, or a per-package `docs/`.

### G8. No "add data-testid" adoption guide
- **What:** the highest-leverage integration tip (adding `data-testid`/`id` to
  elements you want pinpointed) is implied but never stated.
- **Fix:** a short "Getting stable selectors" section in the README.

### G9. No release process / changelog / semantic-release
- **What:** package versions sit at `0.1.0` with no automated release pipeline or
  changelog.
- **Fix:** add semantic-release (or release-please) once G1's publish path is
  unblocked.

### G10. Screenshot null-on-taint has no triager-facing hint
- **What:** `screenshotNode` returns `null` on cross-origin/tainted canvas (and
  on canvas-heavy pages like three.js), but the report carries no explanation —
  a triager just sees `screenshot: null`.
- **Fix:** add a `screenshotError`/`screenshotNote` field explaining *why* it is
  null.

## Blocked root cause

- **npm publishing (G1–G3) is blocked on an npm account.** Account creation sits
  behind Cloudflare (403 / "Just a moment") plus email verification and mandatory
  2FA, all human-only by design. A one-time "Automation" token from a human
  unblocks G1–G3 and enables npm installs.
