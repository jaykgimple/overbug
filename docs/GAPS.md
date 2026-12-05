# Overbug - known gaps (documentation + implementation)

Curated live inventory of gaps, triaged. Each entry: what is wrong, why it
matters, and the fix. Kept up to date as the maintenance loop closes items.

## Status (updated for 0.1.1)

Not planned (Jay's decision, 2026-12-05): **G1** (npm - not doing it), **G9**
(semantic-release - npm-centric, dropped; CHANGELOG.md is hand-maintained).
Neither blocks adoption; distribution is the IIFE bundle via jsDelivr/self-host.

All fixable gaps are now closed as of 0.1.1: **G2** (jsDelivr CDN), **G3**
(honest install docs), **G4** (annotate wired), **G5** (selector skips utility
classes), **G6** (server auth + rate limit), **G7** (API reference), **G8**
(data-testid guide), **G10** (screenshotNote), **G11** (viewport annotate
screenshot).

## Distribution (blocks real adoption)

### G1. Scoped packages are not published (npm is out of scope)
- **Status:** NOT PLANNED (Jay's decision, 2026-12-05: we are not doing npm).
- **What:** sibling deps use `workspace:*`, which only resolves inside the
  monorepo, so `@overbug/core` etc. are not standalone-installable.
- **Distribution is the IIFE bundle only:** jsDelivr (tracked `cdn/`) or
  self-host. External consumers use the bundle, not the scoped packages.

### G2. The IIFE bundle is not published anywhere
- **Status:** CLOSED. Bundle committed to a tracked `cdn/` path and released at
  `v0.1.0`; served by jsDelivr:
  `https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.1.0/cdn/overbug.global.js`
  (verified HTTP 200). Also attached to the GitHub Release.

### G3. Docs claim `npm install @overbug/core` while it is unpublished
- **Status:** CLOSED. README "Install" now states Overbug is not on npm and
  points to the IIFE script-tag (jsDelivr/vendor) path only.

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
- **Status:** CLOSED in 0.1.1 (`stableClass`/`isUtilityClass` skip utility-class
  noise; the selector now prefers semantic classes).
- **What:** when a tapped element lacks `id`/`data-testid`/`data-test`, `cssPath`
  falls back to class-based `:nth-of-type`, which picks up utility classes (e.g.
  Tailwind `bg-white`, `max-w-6xl`) that are fragile.
- **Why it matters:** a Tailwind-styled nav link once resolved to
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

### G11. Annotate overlay uses the element screenshot, too small to annotate
- **Status:** CLOSED in 0.1.1 (annotate now captures the viewport via
  `screenshotViewport`).
- **What:** the QC annotate step draws over `payload.screenshot`, which is the
  ELEMENT's bounding box (`screenshotNode`). A nav link or logo renders as
  ~127x28 px, far too small for meaningful annotation.
- **Fix:** capture the viewport (or a padded region around the element) for the
  annotation layer, and keep the tight element screenshot only for the report
  fingerprint.

## Documentation

### G7. No per-package API reference
- **Status:** CLOSED in 0.1.1 (`docs/API.md` documents every package's exports).
- **What:** `.d.ts` types exist, but there is no generated API reference beyond
  the README summary.
- **Fix:** add TypeDoc (or equivalent) output, or a per-package `docs/`.

### G8. No "add data-testid" adoption guide
- **What:** the highest-leverage integration tip (adding `data-testid`/`id` to
  elements you want pinpointed) is implied but never stated.
- **Fix:** a short "Getting stable selectors" section in the README.

### G9. No release process / changelog / semantic-release
- **Status:** NOT PLANNED (no npm). CHANGELOG.md is hand-maintained; releases are
  git tags + jsDelivr `@<tag>` pins. No semantic-release (it is npm-centric).

### G10. Screenshot null-on-taint has no triager-facing hint
- **What:** `screenshotNode` returns `null` on cross-origin/tainted canvas (and
  on canvas-heavy pages like three.js), but the report carries no explanation —
  a triager just sees `screenshot: null`.
- **Fix:** add a `screenshotError`/`screenshotNote` field explaining *why* it is
  null.

## Distribution decision

- **No npm (Jay's decision, 2026-12-05).** Overbug is not published to any
  registry. External distribution is the IIFE bundle only: jsDelivr (tracked
  `cdn/`) or self-hosted vendor. Keep `cdn/overbug.global.js` in sync with the
  widget build and bump the tag on each release.
