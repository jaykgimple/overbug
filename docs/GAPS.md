# Overbug - known gaps

Curated inventory of open gaps, triaged. Each entry: what is wrong, why it
matters, and the fix. Kept up to date as the maintenance loop closes items.

## Open (v0.2.0)

### G1. `mode` config is vestigial
- `WidgetConfig.mode` (`simple` / `qc`) is accepted but not wired: the widget
  always shows the full form + capture toolbar. Either implement a `simple`
  form-only mode or drop the field from the config and docs.

### G2. CDN bundle + release tag are manual
- `cdn/overbug.global.js` and the release `git tag` are updated by hand. A
  release = rebuild the widget, copy to `cdn/`, commit, tag, push. No automation.

### G3. Social preview image is web-UI only
- The repo social preview (og:image) is set via GitHub Settings > General >
  Social preview; no API or file drives it. `assets/social-preview.png` is the
  canonical image to upload there.

## Closed (historical)

- **0.1.1:** annotate wired, selector stability, server auth + rate limit, API
  reference, data-testid guide, snapshot note, viewport annotate.
- **0.2.0:** full form, threads, triage, kanban console, REST API, admin token.

## Distribution decision

No npm (Jay's decision). Distribution is the IIFE bundle only: jsDelivr (tracked
`cdn/`) or self-hosted vendor. Keep `cdn/overbug.global.js` in sync with the
widget build and bump the tag on each release.