# Changelog

All notable changes to Overbug, hand-maintained (SemVer). Overbug is not published
to any registry; distribution is the IIFE bundle via jsDelivr/self-host.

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
