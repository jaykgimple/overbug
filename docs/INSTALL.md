# Overbug - installation and setup guide

A complete end-to-end walkthrough: add the bundle, configure it, decide where
reports go, run the optional self-host receiver, and verify a report lands.

Overbug is a single pre-built JavaScript file (an IIFE bundle, zero dependencies)
that drops a floating bug pill into your page. Click it and a full feedback form
opens: comment-first, with screen capture, an element picker, attachments, and a
"My feedback" thread view. It is not on any package registry - you load the file
from the CDN or vendor it into your own assets.

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.5.2/cdn/overbug.global.js"></script>
<script>
  Overbug.init({
    endpoint: 'https://feedback.example.com',   // your Overbug server base URL
    identity: { userId: 'u_123', email: 'tester@example.com' },
  })
</script>
```

That is the whole client install. Everything below is configuration and the
server side.

## 1. Add the bundle

Choose one distribution path; both are the same file.

**A. CDN (jsDelivr), pinned to a release tag.** Recommended for quick
integration; pin the `@vX.Y.Z` tag so a future change never silently changes
your widget.

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.5.2/cdn/overbug.global.js"></script>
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

- `Overbug.init(config)` - mount the pill + form.
- Returns `{ destroy, captureNow, config }`.

## 2. Configure

`Overbug.init` takes one object. Everything except the transport is optional and
filled with sensible defaults.

| Option | Type | Default | Meaning |
| :--- | :--- | :--- | :--- |
| `endpoint` | `string` | (required\*) | Server base URL; reports `POST` to `${endpoint}/api/reports`. |
| `onReport` | `(payload) => void` | (required\*) | Alternative to `endpoint`: handle the payload in-page (no server). |
| `identity` | `object` | `{}` | Who filed it: `userId`, `email`, `role`, `qc` (host-passthrough; Overbug keeps no user store). |
| `form` | `boolean` | `true` | Show the full form (type / severity / title / labels / attachments / email). |
| `threads` | `boolean` | `true` | Show the "My feedback" thread view (needs `endpoint` + `identity.userId`). |
| `annotate` | `boolean` | `true` | Allow annotation (pen / arrow / box / text) after a screenshot. |
| `position` | `'bottom-right' \\| 'bottom-left' \\| 'top-right' \\| 'top-left'` | `'bottom-right'` | Pill corner. |
| `label` | `string` | `'Report bug'` | Accessible name for the pill (the pill itself shows a bug icon). |
| `palette` | `'rose' / 'ocean' / 'forest' / 'amber' / 'violet'` | `'rose'` | Named theme: accent + hover + soft tint + contrast text (see the list below). |
| `color` | `string` | (none) | Deprecated: a raw accent that overrides `palette` (hover/soft auto-derived). Prefer `palette`. |
| `enableScreenshot` | `boolean` | `true` | Include a screenshot. Can be `null` on tainted canvases (see Troubleshooting). |
| `enableConsole` | `boolean` | `true` | Capture recent `console.*` + runtime errors. |
| `enableNetwork` | `boolean` | `true` | Capture recent fetch/XHR entries with timing. |
| `enableSnapshot` | `boolean` | `true` | Include a script-stripped DOM snapshot (HTML) for triage. |

\* Exactly one of `endpoint` or `onReport` is required; `init` throws without one.

### 2a. Palettes

`palette` picks one of five themes. Each sets the accent, its hover shade, a
soft tint, and the text that sits on the accent (all WCAG AA contrast):

- `rose` (default): accent `#e11d48`, hover `#be123c`, soft `#ffe4e6`
- `ocean`: accent `#0369a1`, hover `#075985`, soft `#e0f2fe`
- `forest`: accent `#15803d`, hover `#166534`, soft `#dcfce7`
- `amber`: accent `#f59e0b`, hover `#d97706`, soft `#fef3c7` (dark `#1c1917` contrast text)
- `violet`: accent `#6d28d9`, hover `#5b21b6`, soft `#ede9fe`

## 3. Where reports go

**Path 1 - your own endpoint (`endpoint`).** Overbug `POST`s the report as JSON
to `${endpoint}/api/reports`. Implement any handler you like; see
[Receiving a report](#8-receiving-a-report) for the payload shape.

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
Node server: a REST API, a JSON-lines store, and a kanban triage console. See the
next section.

## 4. Self-host the receiver (optional)

The server is a single Node process, no install, no database - it appends each
report to a JSONL file:

```bash
# from a checkout of the repo
node packages/server/dist/cli.js 8080 ./overbug-reports.jsonl
```

Now point `endpoint` at `http://localhost:8080`, post reports, and triage them
in the kanban console at `http://localhost:8080/admin`.

Configuration via environment variables:

| Variable | Meaning |
| :--- | :--- |
| `OVERBUG_TOKEN` | Require a shared secret on `POST /api/reports`. Send it as `Authorization: Bearer <token>` or the `x-overbug-token` header. |
| `OVERBUG_ADMIN_TOKEN` | Required to use the admin console and the read/triage/reply endpoints. Send `Authorization: Bearer <token>` or the `x-overbug-admin-token` header. When unset, admin routes are unavailable. |
| `OVERBUG_RATE_LIMIT` | Max `POST`s per minute per IP (0 / unset = unlimited). |
| `OVERBUG_CORS` | Allowed origin for CORS (default `*`). |
| `OVERBUG_DATA` | Output file (overrides the second CLI arg). |
| `OVERBUG_WIDGET` | Path to a widget bundle to serve at `/widget.js`. |
| `OVERBUG_PORT` | Port (overrides the first CLI arg). |

```bash
OVERBUG_ADMIN_TOKEN=sekrit OVERBUG_RATE_LIMIT=60 node packages/server/dist/cli.js 8080 reports.jsonl
```

The REST API is the agent interface: submit, list, detail, triage, reply,
threads, and mark-read. See [`docs/API.md`](API.md#http-api-rest) for the full
endpoint + auth reference with `curl` examples.

You can also embed the handler in an existing Node app (Express, Fastify, plain
`http`) instead of the CLI:

```js
import { createServer, createReportHandler, JsonStore } from '@overbug/server'

const store = new JsonStore('./reports.jsonl')
createServer(store, { adminToken: 'sekrit', rateLimitPerMinute: 60 }).listen(8080)
// or as a middleware/handler in your app:
// app.post('/report', createReportHandler(store, { adminToken: 'sekrit' }))
```

## 5. Framework integrations

**Plain HTML / any framework:** use the script tag in step 1 and `Overbug.init`.

**React:** load the bundle once, then use the hook or the component.

```tsx
'use client'
import { useOverbug } from '@overbug/react'

export function OverbugWidget() {
  useOverbug({ endpoint: '/api', identity: { userId, email } })
  return null
}
```

**Programmatic capture:** `Overbug.init(...)` returns `{ captureNow, destroy }`.
`captureNow()` opens the element picker on demand; `destroy()` removes the pill
and stops all capture taps.

## 6. Identity and gating (the production pattern)

Overbug keeps **no** user data; it stamps whatever identity you pass onto the
report. In a real deployment:

- Pass the signed-in user from your auth context (`userId`, `email`) so the
  "My feedback" thread view works.
- Gate the widget so only testers/internal users see it:

```js
if (currentUser.roles.includes('qc')) {
  Overbug.init({
    endpoint: '/api',
    identity: { userId: currentUser.id, email: currentUser.email },
  })
}
```

## 7. Stable selectors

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

## 8. Receiving a report

A report is `POST`ed as JSON to `${endpoint}/api/reports`. Shape:

```json
{
  "version": "0.5.1",
  "meta": { "userId": "u_123", "email": "tester@example.com" },
  "page": { "url": "...", "referrer": "...", "viewport": {}, "userAgent": "...", "timezone": "..." },
  "fingerprint": { "tag": "button", "id": "cta", "selector": "button#cta" } | null,
  "screenshot": "data:image/png;base64,..." | null,
  "screenshotNote": null,
  "network": [],
  "console": [],
  "errors": [],
  "snapshot": "<html>... script-stripped DOM ...</html>" | null,
  "annotations": [],
  "type": "bug",
  "severity": "medium",
  "title": null,
  "message": "Pay button does nothing",
  "labels": [],
  "email": null,
  "attachments": [],
  "clientId": "9f2a1c3b"
}
```

`meta` echoes your `identity`. `page.url` and `page.referrer` have tokens
redacted automatically. `clientId` makes a resubmit idempotent.

## 9. Security notes (read before exposing the receiver)

- **Every captured field is untrusted DOM/navigation data.** Treat `snapshot`,
  `console` args, `network` URLs and anything under `page` as *plain text*.
  Never render them as HTML. The admin console escapes everything.
- `snapshot` is a *redaction* (scripts + event handlers stripped), not strict
  sanitization. Escape it before display.
- Put the receiver behind `OVERBUG_ADMIN_TOKEN` (admin) and restrict `OVERBUG_CORS`
  when it is reachable from the internet.
- The library itself is read-only: no `eval`, `innerHTML`, or network on the page.
  See `SECURITY.md` for the full trust model.

## 10. Troubleshooting

| Symptom | Cause / fix |
| :--- | :--- |
| `screenshot` is `null` with `screenshotNote` set | A cross-origin `<img>` or web font taints the canvas and `toDataURL` throws. Set `enableScreenshot: false` for such pages, or add server-side headless capture. |
| No pill appears | The script didn't load (check the URL/tag) or `init` threw because neither `endpoint` nor `onReport` was set. Check the browser console. |
| `POST` returns `401` | `OVERBUG_TOKEN` is set on the server but not sent by the client; add the `Authorization` header. |
| `POST` returns `429` | `OVERBUG_RATE_LIMIT` exceeded; raise it or slow the traffic. |
| CORS error in the console | The `endpoint` origin doesn't allow your page origin. Set `OVERBUG_CORS` to the page origin. |
| "My feedback" tab is missing | Requires `threads: true`, a reachable `endpoint`, and `identity.userId`. |
| Submit fails on an HTTPS page | The `endpoint` must be HTTPS too (browsers block mixed content). |
| Selector still looks unstable | The element has no `id`/`data-testid` and only utility classes. Add `data-testid` (section 7). |

## 11. End-to-end verification

To confirm a report flows, any passed step proves the pipeline:

1. Start the receiver: `node packages/server/dist/cli.js 8787 /tmp/reports.jsonl`.
2. Load a page with the script tag and `Overbug.init({ endpoint: 'http://localhost:8787' })`.
3. Click the pill, type a comment, optionally screenshot or pick an element, submit.
4. `GET http://localhost:8787/api/reports` lists the report; the file has one JSON
   line per report; `http://localhost:8787/admin` opens the triage console.

## 12. Updating an existing install

A self-hosted bundle is a single file, so updating it is replacing that file
with the latest release. Overbug ships a small, optional helper that does this
safely:

```bash
./update/update.sh /path/to/your-app/public/overbug.global.js
```

What it does:

1. Detects the installed version from the version stamp in the bundle.
2. Resolves the latest Overbug release tag from GitHub.
3. If a newer version exists, downloads the bundle from jsDelivr, verifies its
   version, and replaces the installed file, keeping a `.bak` of the old one.

Requirements: `bash`, `curl`, `git`, and network access to `github.com` and
`cdn.jsdelivr.net`.

### Removing the update capability

The update helper is completely separate from the widget and server. An org
that does not want it can remove it entirely:

```bash
rm -rf update/
```

That is the whole removal. The widget and server are unaffected. The only trace
left in a running install is the `Overbug.version` string, which is a plain
version stamp (used for support and debugging), not an update mechanism: it
does not fetch, write, or phone home.

### Checking the installed version

Any install can report its version at runtime:

```js
console.log(Overbug.version) // e.g. "0.5.1"
```

The same version is stamped into every report's `version` field.

## Further reading

- `README.md` - overview, quick start, package list.
- `docs/API.md` - per-package API + the full REST API reference.
- `SECURITY.md` - trust model and reporting.