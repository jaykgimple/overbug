# CDN bundle

`overbug.global.js` is the pre-built IIFE bundle of `@overbug/widget` (exposes
the global `Overbug`). It is committed here so jsDelivr can serve it directly:

https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.5.0/cdn/overbug.global.js

## Regenerate (on each release)

Run `./scripts/release.sh vX.Y.Z` from the repo root: it rebuilds the bundle,
copies it here, commits, tags, and pushes. Then finish the manual steps the
script prints: bump the version stamp in `packages/widget/src/report.ts`, update
the `@vX.Y.Z` pins in `README.md`, `docs/INSTALL.md`, and this file, and add a
CHANGELOG entry.