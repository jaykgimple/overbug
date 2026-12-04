# Changelog

All notable changes to Overbug. Versioning follows SemVer (once npm publishing
is enabled, this is generated automatically; until then it is hand-maintained).

## 0.1.1 (unreleased)

- **Fixed:** `@overbug/widget` actually wires `@overbug/annotate` - the QC flow
  now opens an annotation step (pen/arrow/box/text) over the screenshot and
  attaches the strokes to the report (`G4`).
- **Added:** `screenshotNote` field explaining *why* a screenshot is `null`
  (tainted canvas, render failure, or disabled) instead of a bare null (`G10`).
- **Added:** optional shared-secret auth (`OVERBUG_TOKEN`) + per-IP rate
  limiting (`OVERBUG_RATE_LIMIT`) on `@overbug/server` (`G6`).
- **Docs:** honest install section (repository is not yet on npm; IIFE bundle is
  the official path), a "Stable selectors" guide (`data-testid`), and server auth
  usage (`G2`/`G3`/`G8`).

## 0.1.0 (2026-12-04)

Initial public release. Six zero-runtime-dependency packages:

- `@overbug/core` - element capture (resolve + fingerprint + selector + React name)
- `@overbug/capture` - screenshot, console, network, page context, redacted snapshot
- `@overbug/annotate` - canvas annotation (serializable strokes)
- `@overbug/widget` - floating pill (IIFE global `Overbug`)
- `@overbug/react` - `useOverbug` hook + `<Overbug>` component
- `@overbug/server` - zero-dep self-host receiver

Backed by CI-as-reviewer (typecheck + test + build + audit), Dependabot
auto-merge for patch/minor, and daily autonomous maintenance.
