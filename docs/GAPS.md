# Overbug - known gaps

Curated inventory of open gaps, triaged. Kept up to date as the maintenance loop
closes items.

## Open

None blocking. The last three (G1-G3) closed in v0.3.0; see below.

### Cleanup: remove the deprecated `color` option
- `WidgetConfig.color` still works as a raw accent (it wins over `palette`) and is
  marked `@deprecated`. Remove it in a future major once `palette` has had time in
  the wild. Low priority; no functional impact while it remains.

## Closed

### v0.5.0 - the design-bar pass

A fresh design critique surfaced shipped-but-dead features and missing
capabilities; all fixed in v0.5.0: dead config (`position`/`label`/`annotate`/
`form`), add-labels input, reporter reply, working annotation swatches + inline
text + one-stage crop-plus-annotate, full-page capture, touch-first picker,
breadcrumbs + pre-init errors, WCAG AA (focus-visible/trap/aria-live/contrast/
dark), privacy (`redact` + PII mask + token), i18n `strings`, the
unstyled-overlay bug, and server hardening (write queue + index, `/api/mine`
auth, reporter reply, webhook, dup grouping, keyboard triage, version drift).

- **G1 (`mode` vestigial)**: `mode` (`simple` / `qc`) was a no-op; removed in v0.3.0.
- **G2 (manual release)**: the CDN bundle + `git tag` were updated by hand;
  `scripts/release.sh` now automates build -> copy -> commit -> tag -> push.
- **G3 (social preview)**: the repo og:image sets only via GitHub's web UI; the
  bug-icon image is set and the repo description updated. Nothing file-driven here.
- **v0.2.0**: full form, threads, triage, kanban console, REST API, admin token.

## Distribution decision

No npm (Jay's decision). Distribution is the IIFE bundle only: jsDelivr (tracked
`cdn/`) or self-hosted vendor. Keep `cdn/overbug.global.js` in sync with the
widget build and bump the tag on each release (use `scripts/release.sh`).
