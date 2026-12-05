# CDN bundle

`overbug.global.js` is the pre-built IIFE bundle of `@overbug/widget` (exposes
the global `Overbug`). It is committed here so jsDelivr can serve it directly:

https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.1.1/cdn/overbug.global.js

Regenerate with `pnpm --filter @overbug/widget build`, then copy
`packages/widget/dist/index.global.js` here.
