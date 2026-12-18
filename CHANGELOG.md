# Changelog

All notable changes to Overbug, hand-maintained (SemVer). Overbug is not published
to any registry; distribution is the IIFE bundle via jsDelivr/self-host.

## 0.5.1 (2026-12-18) - fix text annotation

- **Fixed:** the annotation text tool did not accept input. The inline text
  field was created on the canvas click, but the browser's default mousedown
  focus-snatch blurred it immediately, so the field committed empty and the text
  never rendered. The annotator now `preventDefault()`s the text-tool pointer
  down, so the field keeps focus and accepts typing.

## 0.5.0 (2026-12-18) - the design-bar pass

A full pass against a fresh design critique. Several shipped-but-dead features
were fixed, and both widget and server gained missing capabilities. Backward
compatible (new options are additive; `/api/mine` auth only activates when a
token is configured).

### Widget

- **Dead config now wired.** `position` (four corners), `label`, `annotate`, and
  `form` were resolved but never applied; they now actually work.
- **Add labels.** The form has an input to add labels (enter-to-add), not just
  remove them.
- **Reporter reply.** "My feedback" now has a live reply box, and the server
  accepts a reply whose `userId` matches the report.
- **Working annotation.** Color + stroke-size swatches now drive the annotator;
  inline draggable text replaces `window.prompt()`. Crop and annotate merge into
  one stage (crop is a tool, not a forced screen).
- **Full-page capture** via `fullPage: true`.
- **Touch-first picker** (pointer events).
- **Breadcrumbs + pre-init errors** ride on every report (a `window.__overbugPre`
  snippet captures errors from before the bundle loads).
- **WCAG 2.2 AA.** `:focus-visible`, focus trap + return, an `aria-live` status
  region, raised reply-meta contrast, and `prefers-color-scheme` dark support.
- **Privacy.** `redact` selectors strip content from the snapshot and hide it in
  the screenshot; password/email/phone/card inputs auto-mask; a `token` is sent
  as `x-overbug-token`.
- **i18n `strings`** catalog overridable per install.
- **Fixed an unstyled-overlay bug.** Overlay CSS now injects into the page (the
  overlays escape the Shadow DOM).

### Server

- **Hardened store.** A serialized write queue plus an in-memory index (no O(n)
  re-parse, no lost replies under concurrency).
- **`/api/mine` auth** when a token is configured.
- **Reporter reply**, an optional **`OVERBUG_WEBHOOK_URL`** outbound hook, and
  **duplicate/regression grouping** on report detail.
- **Keyboard triage + version-drift banner** in the admin console.

## 0.4.0 (2026-12-18) - version stamp + update helper

- **`Overbug.version`.** The bundle now exposes its release version as
  `Overbug.version` (a plain string), so a self-hosted install can report what
  it is running and the update helper can detect it.
- **Update helper.** A standalone, optional `update/` directory with
  `update.sh` updates a self-hosted bundle to the latest release (detect ->
  fetch -> verify -> replace, with a `.bak`). It is completely separate from
  the widget and server; delete `update/` to remove the capability.
- **Docs.** README + INSTALL document the update path and how to remove it.

## 0.3.0 (2026-12-18) - color palettes

- **Palettes.** New `palette` option with five themes: `rose` (default), `ocean`,
  `forest`, `amber`, `violet`. Each sets the accent, its hover shade, a soft tint,
  and the WCAG-AA contrast text that sits on the accent (amber uses a dark text).
  Theming now runs on CSS custom properties instead of a `VAR` placeholder, and
  the pill / submit / primary-button gain hover shades.
- **`mode` removed.** The vestigial `mode` (`simple` / `qc`) option is gone: the
  widget always shows the full form + capture toolbar.
- **`color` deprecated.** Kept as a backward-compatible escape hatch (a raw accent
  that wins over `palette`, with hover/soft derived via `color-mix`). Prefer `palette`.
- **Release script.** `./scripts/release.sh vX.Y.Z` rebuilds the CDN bundle,
  commits, tags, and pushes.

### Breaking changes

- `mode` is removed from `WidgetConfig` (it was a no-op).
- `ResolvedConfig.color` is now `ResolvedConfig.theme` (a `ResolvedTheme`).

## 0.2.0 (2026-12-17) - the complete feedback product

Overbug grows from a capture library into a full self-hostable feedback product.

- **Widget form.** The pill opens a comment-first form (progressive disclosure
  for type / severity / title / labels / email) with a capture toolbar
  (screenshot, element picker, attachments). New `form` / `threads` options.
- **Capture.** Screenshot -> crop -> full-screen annotation (pen/arrow/box/text,
  undo/clear). Touch-first element picker with a confirm step.
- **Threads.** "My feedback" tab: the reporter's reports, status
  (open/reviewed/resolved), admin replies, and an unread badge on the pill.
  Draft recovery via localStorage.
- **Server.** REST API (submit/list/detail/triage/reply/threads/mark-read),
  idempotent dedup by `clientId`, durable JSON-lines store (`update`/`addReply`),
  a three-column kanban admin console (bulk + reply templates), `/widget.js`
  bundle serving, and an `adminToken` for read/triage.
- **Docs.** README rewritten (screenshots, mermaid flow, agent + REST guide);
  full REST reference in `docs/API.md`; INSTALL rewritten for v0.2.0.

### Breaking changes

- `endpoint` is now the server BASE URL; reports POST to `${endpoint}/api/reports`
  (previously `endpoint` was the direct POST target).
- Triage statuses are `open` / `reviewed` / `resolved`.

## 0.1.1 (2026-12-05)

- **Fixed:** `@overbug/widget` actually wires `@overbug/annotate` - the QC flow
  now opens an annotation step (pen/arrow/box/text) over the screenshot and
  attaches the strokes to the report (`G4`).
- **Added:** `screenshotNote` field explaining *why* a screenshot is `null`
  (tainted canvas, render failure, or disabled) instead of a bare null (`G10`).
- **Added:** optional shared-secret auth (`OVERBUG_TOKEN`) + per-IP rate
  limiting (`OVERBUG_RATE_LIMIT`) on `@overbug/server` (`G6`).
- **Docs:** install section points to the IIFE bundle (jsDelivr/self-host) as the
  only distribution, a "Stable selectors" guide (`data-testid`), and server auth
  usage (`G2`/`G3`/`G8`).
- **Fixed:** the selector no longer anchors on utility classes (Tailwind
  `bg-white`, `flex`, `gap-2.5`, ...); `stableClass()`/`isUtilityClass()` prefer
  semantic classes so selectors survive refactors instead of drifting with layout
  tweaks (`G5`).
- **Fixed:** the annotate layer now captures the VIEWPORT (new
  `screenshotViewport`) instead of the tiny element rect, so small targets are
  actually annotatable (`G11`).
- **Docs:** per-package API reference at `docs/API.md` (`G7`).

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
