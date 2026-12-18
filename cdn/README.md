# CDN bundle

`overbug.global.js` is the pre-built IIFE bundle of `@overbug/widget` (exposes
the global `Overbug`). It is committed here so jsDelivr can serve it directly:

https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.2.0/cdn/overbug.global.js

## Regenerate (on each release)

1. `pnpm --filter @overbug/widget build`
2. Copy `packages/widget/dist/index.global.js` here.
3. Commit, then `git tag vX.Y.Z` and `git push --tags`.
4. Update the `@vX.Y.Z` pins in `README.md`, `docs/INSTALL.md`, and this file.