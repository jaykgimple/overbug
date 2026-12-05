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
| `submitReport` | `(payload, cfg) => Promise<{ id: string }>` - POST to `cfg.endpoint`. |

`WidgetConfig`: `endpoint`, `mode` (`simple` / `qc`), `identity`, `annotate` (default true),
`enableScreenshot` (default true), `enableConsole`/`enableNetwork`/`enableSnapshot`, `color`, `label`, `position`.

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
| `createServer` | `(store: Store, opts?: HandlerOptions) => http.Server` - POST acceptor + escaped admin view. |
| `createReportHandler` | `(store, opts?) => (req, res) => void` - framework-agnostic handler. |
| `JsonStore` | `(file: string) => Store` - append-only JSON-lines storage. |
| `MemoryStore` | in-memory `Store` (via `createServer` defaults). |

`HandlerOptions`: `cors?`, `token?` (shared secret; `Authorization: Bearer` or `x-overbug-token`),
`rateLimitPerMinute?`. Env via the CLI: `OVERBUG_TOKEN`, `OVERBUG_RATE_LIMIT`, `OVERBUG_CORS`, `OVERBUG_DATA`.
