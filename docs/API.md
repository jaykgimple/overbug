# Overbug API reference

Per-package public surface. Everything is tree-shakeable and zero-runtime-dependency;
all captures are read-only (no DOM writes, no `eval`/`innerHTML`, no network).

## @overbug/core - element resolve + fingerprint

```ts
import { resolveTarget, cssPath, fingerprint } from '@overbug/core'
```

| Export | Signature / shape |
| :--- | :--- |
| `resolveTarget` | `(el: Element, opts?: ResolveOptions) => Element | null` - walk up from `el` to the nearest identified/interactive/meaningful ancestor (skip wrappers). |
| `isInteractive` | `(el: Element) => boolean` - does the element accept interaction. |
| `isSkippable` | `(el: Element) => boolean` - is the element a layout wrapper to skip. |
| `hasIdentity` | `(el: Element) => boolean` - has an id / test-id / role / aria-label. |
| `cssPath` | `(el: Element) => string` - unique CSS selector, preferring `id` > `data-testid`/`data-test`/`data-cy` > `name`/`aria-label` > a stable class > `:nth-of-type`. Skips utility classes (Tailwind `bg-white`, etc.) for stability. |
| `cssPathFallbacks` | `(el: Element) => string[]` - alternative selectors, most-stable first. |
| `escapeCss` | `(value: string) => string` - CSS-identifier escape with a manual fallback. |
| `classes` | `(el: Element) => string[]` - safe class list (SVG-safe). |
| `firstClass` | `(el: Element) => string \| null` - first raw class. |
| `stableClass` | `(el: Element) => string \| null` - first non-utility class. |
| `isUtilityClass` | `(name: string) => boolean` - is it a presentation-only utility token. |
| `reactComponentName` | `(el: Element) => string \| null` - best-effort `__reactFiber$` component name (dev builds only). |
| `fingerprint` | `(el: Element, opts?: FingerprintOptions) => ElementFingerprint` - full capture: tag, id, classes, text, test ids, href, aria, input, selector, context. |
| `describe` / `elementLabel` | human-readable label helpers. |

## @overbug/capture - page + environment capture

```ts
import { screenshotViewport, captureConsole, captureNetwork } from '@overbug/capture'
```

| Export | Signature / shape |
| :--- | :--- |
| `screenshotNode` | `(node: Element, opts?: ScreenshotOptions) => Promise<string \| null>` - best-effort PNG of an element (SVG foreignObject; `null` on taint). |
| `screenshotPage` | `(opts?) => Promise<string \| null>` - full-page PNG (renders `documentElement`). |
| `screenshotViewport` | `(opts?) => Promise<string \| null>` - current-viewport PNG (full page cropped to the visible rect). Used by the annotate layer. |
| `captureConsole` | `() => ConsoleCapture` - middleware-style console tap (`entries`, `errors`, `stop`). |
| `captureNetwork` | `() => NetworkCapture` - fetch/XHR timing tap (`entries`, `stop`). |
| `pageInfo` | `() => PageInfo` - url, referrer, title, viewport, user-agent, timezone. |
| `redactUrl` | `(url: string) => string` - strip query/fragment tokens. |
| `domSnapshot` | `(root: Element, opts?: SnapshotOptions) => string \| null` - serialized, script/event-handler-stripped HTML. |
| `timezone` | `() => string` - IANA timezone (best-effort). |

## @overbug/annotate - canvas annotation

```ts
import { createAnnotator, serializeStrokes } from '@overbug/annotate'
```

| Export | Signature / shape |
| :--- | :--- |
| `createAnnotator` | `(canvas: HTMLCanvasElement, opts?: AnnotatorOptions) => Annotator` - pen/arrow/box/ellipse/text drawing over a canvas. `Annotator` has `setTool`, `setColor`, `setSize`, `clear`, `undo`, `strokes()`, `setStrokes`, `toDataURL`, `destroy`. |
| `toLocalPoint` | `(e, rect) => Point` - map a pointer event to local canvas coordinates. |
| `renderStroke` | `(ctx, stroke) => void` - draw one stroke, no state. |
| `newStroke` | `(tool, color, size, point, text?) => Stroke` - construct a stroke. |
| `serializeStrokes` / `deserializeStrokes` | wire/parse format (for embedding in reports). |
| `strokeBounds` | `(strokes) => bounds \| null` - union bounding box. |

Types: `Stroke`, `Point`, `Tool` (`pen` / `arrow` / `box` / `ellipse` / `text`).

## @overbug/widget - the drop-in pill (bundle global: `Overbug`)

```ts
import { init } from '@overbug/widget'
// script-tag form: window.Overbug.init(config)
```

| Export | Signature / shape |
| :--- | :--- |
| `init` | `(config: WidgetConfig) => OverbugInstance` - inject the floating pill. `OverbugInstance` = `{ destroy, captureNow, config }`. |
| `resolveConfig` | `(config: WidgetConfig) => ResolvedConfig` - defaults + validation. |
| `assembleReport` | captures the fingerprint + screenshot + console/network/snapshot into a `ReportPayload`. |
| `submitReport` | `(payload, cfg) => Promise<void>` - POSTs to `${cfg.endpoint}/api/reports`; throws on non-2xx. |
| `version` | `string` - the release version (e.g. `"0.5.1"`), exposed as `Overbug.version`. |

`WidgetConfig`: `endpoint` (server base URL) or `onReport` (in-page handler),
`identity` (`userId` / `email` / `role` / `qc`), `form`, `threads`, `annotate`, `enableScreenshot` /
`enableConsole` / `enableNetwork` / `enableSnapshot`, `palette` (one of `rose` /
`ocean` / `forest` / `amber` / `violet`), `color` (deprecated raw accent override),
`label`, `position`, `token` (shared secret sent as `x-overbug-token`), `redact`
(CSS selectors stripped from snapshot + hidden in screenshot), `fullPage`
(capture the whole page), `strings` (partial copy overrides).

## @overbug/react - React bindings

```ts
import { useOverbug, Overbug } from '@overbug/react'
```

| Export | Signature / shape |
| :--- | :--- |
| `useOverbug` | `(config: WidgetConfig) => void` - mounts the widget on effect, tears it down on unmount. |
| `Overbug` | `(props: OverbugProps) => null` - zero-render declarative wrapper. |

## @overbug/server - self-host receiver (Node stdlib only)

```ts
import { createServer, createReportHandler, JsonStore } from '@overbug/server'
```

| Export | Signature / shape |
| :--- | :--- |
| `createServer` | `(store: Store, opts?: HandlerOptions) => http.Server` - full REST API + kanban console + `/widget.js`. |
| `createReportHandler` | `(store, opts?) => (req, res) => void` - framework-agnostic handler (same routes). |
| `JsonStore` | `(file: string) => Store` - append-only JSON-lines storage (durable across restarts). |

`Store`: `append(report)` / `list()` / `get(id)` / `update(id, patch)` / `addReply(id, reply)`.

`HandlerOptions`: `cors?`, `token?` (gates POST + `/api/mine`), `adminToken?` (gates read/triage/reply + console),
`rateLimitPerMinute?`, `widgetBundle?` (JS served at `/widget.js`), `webhookUrl?`
(fire-and-forget POST of a JSON summary on each new report). Env via the CLI:
`OVERBUG_TOKEN`, `OVERBUG_ADMIN_TOKEN`, `OVERBUG_RATE_LIMIT`, `OVERBUG_CORS`, `OVERBUG_DATA`,
`OVERBUG_WIDGET`, `OVERBUG_PORT`, `OVERBUG_WEBHOOK_URL`.

## HTTP API (REST)

This is the interface an agent (or any programmatic client) uses to ingest and
triage reports. The widget calls `POST /api/reports`; an agent calls the rest.

### Auth

- `token` (`OVERBUG_TOKEN`): required on `POST /api/reports` when set. Send
  `Authorization: Bearer <token>` or `x-overbug-token: <token>`.
- `adminToken` (`OVERBUG_ADMIN_TOKEN`): required on the read/triage/reply endpoints
  and the `/admin` console. Send `Authorization: Bearer <token>` or
  `x-overbug-admin-token: <token>`. Header-only; the URL `?token=` is not
  accepted. When unset, admin routes fail closed (401).

| Method | Path | Body | Response | Auth |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/reports` | report payload | `201 { id }` | `token` |
| `GET` | `/api/reports` | - | `200 { reports: StoredReport[] }` | `adminToken` |
| `GET` | `/api/reports/:id` | - | `200 { report, related, relatedCount }` | `adminToken` |
| `PATCH` | `/api/reports/:id` | `{ status?, comment? }` | `200 { report }` | `adminToken` |
| `POST` | `/api/reports/:id/replies` | `{ body, userId? }` | `201 { reply }` | `adminToken` or matching reporter `userId` |
| `GET` | `/api/mine?userId=<id>` | - | `200 { threads: Thread[], unread }` | `token` (when set) |
| `POST` | `/api/mine/read?userId=<id>` | - | `200 { success: true }` | `token` (when set) |

`status` is one of `open` | `reviewed` | `resolved`. `PATCH` stamps `reviewedAt` /
`resolvedAt` on transition, and `comment` carries the admin note (surfaced to the
reporter). `POST /api/reports` is idempotent: resubmitting the same `clientId`
returns the existing `id` instead of duplicating.

### Examples

```bash
# submit (what the widget does)
curl -X POST https://host/api/reports -H 'Content-Type: application/json' \
  -d '{"version":"0.5.1","type":"bug","message":"Pay button does nothing","clientId":"abc"}'

# list
curl -H 'x-overbug-admin-token: TOKEN' https://host/api/reports

# triage
curl -X PATCH -H 'x-overbug-admin-token: TOKEN' -H 'Content-Type: application/json' \
  -d '{"status":"resolved","comment":"Fixed in v1.4"}' https://host/api/reports/<id>

# reply to the reporter
curl -X POST -H 'x-overbug-admin-token: TOKEN' -H 'Content-Type: application/json' \
  -d '{"body":"Thanks, we are on it."}' https://host/api/reports/<id>/replies
```

### StoredReport shape

```ts
{
  id: string                 // sha256(body).slice(0,12), deduped via clientId
  receivedAt: string          // ISO timestamp
  payload: ReportPayload      // the untrusted report (fingerprint, console, snapshot, ...)
  status: 'open' | 'reviewed' | 'resolved'
  comment: string | null      // admin note (shown to the reporter)
  reviewedBy: string | null
  reviewedAt: string | null
  resolvedAt: string | null
  lastUserViewedAt: string | null
  replies: { id, body, authorName, createdAt }[]
}
```

### The JSON-lines store (no HTTP)

The server also appends one JSON report per line to its data file, so an agent
can `tail -f` it and ingest reports with zero API round-trips.
