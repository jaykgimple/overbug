# Overbug - installation and setup guide

A complete, end-to-end setup walkthrough: add the bundle, configure it, decide
where reports go, run the optional self-host receiver, and verify a report lands.

Overbug is a single pre-built JavaScript file (an IIFE bundle, zero dependencies)
that drops a floating "Report bug" pill into your page. It is not on any package
registry - you load the file directly from the CDN or vendor it into your own assets.

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.1.1/cdn/overbug.global.js"></script>
<script>
  Overbug.init({
    endpoint: 'https://example.com/api/overbug/report',
    identity: { userId: 'u_123', email: 'tester@example.com', role: 'qc', qc: true },
  })
</script>
```

That is the whole client install. Everything below is configuration and the
server side.

## 1. The two modes

Overbug has two capture modes; pick one per integration.

- **`qc` (default)** - click the pill, then click the element you want to flag. An
  annotation step opens over a screenshot (pen / arrow / box / text) so the
  tester can circle the problem, then submit. Best for QA and tester-facing
  widgets.
- **`simple`** - one button. Clicking the pill immediately captures the page
  (context, screenshot, console, network) and submits. No element selection, no
  annotation. Best for "report a problem on this page" feedback.

```js
Overbug.init({ endpoint: URL, mode: 'simple' })               // report a problem, now
Overbug.init({ endpoint: URL, mode: 'qc' })                   // select + annotate + submit (default)
```

## 2. Add the bundle

Choose one of two distribution paths. Both are the same file.

**A. CDN (jsDelivr), pinned to a release tag.** Recommended for quick
integration; pin the `@vX.Y.Z` tag so a future change never silently changes
your widget.

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.1.1/cdn/overbug.global.js"></script>
```

**B. Self-host (vendor).** Copy the built bundle into your own `public/` and
serve it from your domain (avoids a third-party CDN, works behind strict CSP):

```bash
# from a checkout of the repo
cp cdn/overbug.global.js /path/to/your-app/public/overbug.global.js
```

```html
<script src="/overbug.global.js"></script>
```

The file exposes a single global, `window.Overbug`:

- `Overbug.init(config)` - mount the pill.
- The return value is `{ destroy, captureNow, config }`.

## 3. Configure

`Overbug.init` takes one object. Everything except the transport is optional and
filled with sensible defaults.

| Option | Type | Default | Meaning |
| :--- | :--- | :--- | :--- |
| `endpoint` | `string` | (required\*) | `POST` target URL for reports. |
| `onReport` | `(payload) => void` | (required\*) | Alternative to `endpoint`: handle the payload in-page (no server). |
| `mode` | `'qc' \| 'simple'` | `'qc'` | Select-and-annotate, or capture-now. |
| `identity` | `object` | `{}` | Who filed it: `userId`, `email`, `role`, `qc` (host-passthrough; Overbug keeps no user store). |
| `annotate` | `boolean` | `true` | Show the annotation step before submit (qc mode). |
| `position` | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'` | Corner for the pill. |
| `label` | `string` | `'Report bug'` | Pill text. |
| `color` | `string` | `'#e11d48'` | Accent color (hex/rgb/hsl; anything else is rejected). |
| `enableScreenshot` | `boolean` | `true` | Include a screenshot. Can be `null` on tainted canvases (see Troubleshooting). |
| `enableConsole` | `boolean` | `true` | Capture recent `console.*` + runtime errors. |
| `enableNetwork` | `boolean` | `true` | Capture recent fetch/XHR entries with timing. |
| `enableSnapshot` | `boolean` | `true` | Include a script-stripped DOM snapshot (HTML) for triage. |

\* Exactly one of `endpoint` or `onReport` is required; `init` throws without one.

## 4. Where reports go

**Path 1 - your own endpoint (`endpoint`).** Overbug `POST`s the report as JSON
to the URL you give. Implement any handler you like; see [Receiving a report](#9-receiving-a-report)
for the payload shape.

**Path 2 - no server (`onReport`).** Handle the report entirely in the browser
(write it to your analytics, open a ticket UI, log it):

```js
Overbug.init({
  onReport: (payload) => {
    console.log('new report', payload)
    myTicketService.create({ ...payload })
  },
})
```

**Path 3 - the bundled self-host receiver (`@overbug/server`).** Zero-dependency
Node server that stores reports to a JSON-lines file and renders a browsable
admin view. See the next section.

## 5. Self-host the receiver (optional)

The server is a single Node file, no install, no database - it appends each
report to a JSONL file:

```bash
# from a checkout of the repo
node packages/server/dist/cli.js 8080 ./overbug-reports.jsonl
```

Now point `endpoint` at `http://localhost:8080`, post reports, and browse them
(and the admin view) at `http://localhost:8080/`.

Configuration via environment variables:

| Variable | Meaning |
| :--- | :--- |
| `OVERBUG_TOKEN` | Require a shared secret on both `POST` and the admin view. Send it as `Authorization: Bearer <token>` or the `x-overbug-token` header. |
| `OVERBUG_RATE_LIMIT` | Max `POST`s per minute per IP (0 / unset = unlimited). |
| `OVERBUG_CORS` | Allowed origin for CORS (default `*`). |
| `OVERBUG_DATA` | Output file (overrides the second CLI arg). |
| `PORT` | Port (overrides the first CLI arg). |

```bash
OVERBUG_TOKEN=sekrit OVERBUG_RATE_LIMIT=60 node packages/server/dist/cli.js 8080 reports.jsonl
```

You can also embed the handler in an existing Node app (Express, Fastify, plain
`http`) instead of the CLI:

```js
import { createServer, createReportHandler, JsonStore } from '@overbug/server'

const store = new JsonStore('./reports.jsonl')
// as a standalone server:
// createServer(store, { token: 'sekrit', rateLimitPerMinute: 60 }).listen(8080)
// or as a middleware/handler in your app:
app.post('/report', createReportHandler(store, { token: 'sekrit' }))
```

## 6. Framework integrations

**Plain HTML / any framework:** use the script tag in step 2 and `Overbug.init`.

**React:** load the bundle once, then use the hook or the component. The hook
mounts the widget and tears it down on unmount; the component is a zero-render
declarative wrapper.

```tsx
'use client'
import { useOverbug } from '@overbug/react'

export function OverbugWidget() {
  useOverbug({ endpoint: '/api/report', identity: { userId, qc: true } })
  return null
}
```

**Programmatic capture:** `Overbug.init(...)` returns `{ captureNow, destroy }`.
`captureNow()` opens the select flow (qc mode) on demand, and `destroy()`
removes the pill and stops all capture taps.

## 7. Identity and gating (the production pattern)

Overbug keeps **no** user data; it stamps whatever identity you pass onto the
report. In a real deployment:

- Pass the signed-in user from your auth context (`userId`, `email`).
- Gate the widget so only testers/internal users see it:

```js
if (currentUser.roles.includes('qc')) {
  Overbug.init({
    endpoint: '/api/overbug/report',
    identity: { userId: currentUser.id, email: currentUser.email, role: 'qc', qc: true },
  })
}
```

## 8. Stable selectors

Overbug's element fingerprint prefers the most stable anchors first:
`id` > `data-testid` / `data-test` / `data-cy` > `name` / `aria-label` > a
semantic class > `:nth-of-type`. Presentation-only utility classes (Tailwind
`bg-white`, `flex`, `gap-2`, etc.) are skipped, so the selector survives layout
refactors.

For pinpoint reports, add a `data-testid` (or `id`) to the elements testers
should be able to flag:

```html
<button data-testid="checkout-pay">Pay now</button>
```

## 9. Receiving a report

A report is `POST`ed as JSON. Shape:

```json
{
  "version": "0.1.1",
  "meta": { "userId": "u_123", "email": "tester@example.com", "role": "qc", "qc": true },
  "page": { "url": "...", "referrer": "...", "title": "...", "viewport": {...}, "userAgent": "...", "timezone": "..." },
  "fingerprint": { "tag": "button", "id": "cta", "text": "Pay now", "selector": "button#cta", "...": "..." },
  "screenshot": "data:image/png;base64,...",
  "screenshotNote": null,
  "network": [ /* recent fetch/XHR entries */ ],
  "console": [ /* recent console entries */ ],
  "errors": [ /* runtime errors */ ],
  "snapshot": "<html>... script-stripped DOM ...</html>",
  "annotations": [ { "tool": "pen", "color": "#e11d48", "points": [{ "x": 10, "y": 20 }] } ]
}
```

`meta` is echo of your `identity`. `page.url` and `page.referrer` have tokens
redacted automatically.

## 10. Security notes (read before exposing the receiver)

- **Every captured field is untrusted DOM/navigation data.** Treat `snapshot`,
  `console` args, `network` URLs and anything under `page` as *plain text*.
  Never render them as HTML. The bundled admin view already HTML-escapes them.
- `snapshot` is a *redaction* (scripts + event handlers stripped), not strict
  sanitization. Escape it before display.
- Put the receiver behind `OVERBUG_TOKEN` and restrict `OVERBUG_CORS` when it is
  reachable from the internet.
- The library itself is read-only: no `eval`, `innerHTML`, `querySelector`, or
  network on the page. See `SECURITY.md` for the full trust model.

## 11. Troubleshooting

| Symptom | Cause / fix |
| :--- | :--- |
| `screenshot` is `null` with `screenshotNote` set | A cross-origin `<img>` or web font "taints" the canvas and `toDataURL` throws. Set `enableScreenshot: false` for such pages, or add a server-side headless capture. |
| No pill appears | The script didn't load (check the URL / tag) or `init` threw because neither `endpoint` nor `onReport` was set. Check the browser console. |
| `POST` returns `401` | `OVERBUG_TOKEN` is set on the server but not sent by the client; add the `Authorization` header or an `identity`-auth'd endpoint. |
| `POST` returns `429` | `OVERBUG_RATE_LIMIT` exceeded; raise it or slow the traffic. |
| CORS error in the console | The `endpoint` origin doesn't allow your page origin. Set `OVERBUG_CORS` (or your framework's CORS) to the page origin. |
| Selector still looks unstable | The element has no `id`/`data-testid` and only utility classes. Add `data-testid` (see section 8). |

## 12. End-to-end verification

To confirm a report flows, any passed step proves the pipeline:

1. Start the receiver: `node packages/server/dist/cli.js 8787 /tmp/reports.jsonl`.
2. Load a page with the script tag and `Overbug.init({ endpoint: 'http://localhost:8787', mode: 'qc' })`.
3. `qc`: click the pill, click an element, draw an annotation, submit. `simple`: click the pill.
4. `GET http://localhost:8787/` shows the stored report; the file has one JSON line per report.

## Further reading

- `README.md` - overview, quick start, package list.
- `docs/API.md` - per-package API reference.
- `SECURITY.md` - trust model and reporting.
- `docs/GAPS.md` - known gaps and their status.
