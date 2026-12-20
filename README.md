# Overbug

**Catch the bug where it lives.**

Overbug is a free, MIT-licensed, self-hostable user-feedback product. Drop one
script tag into your app and you get a floating "report a bug" button that opens
a full feedback form: screen capture with annotation, an element picker,
attachments, and a "My feedback" thread view. Pair it with the zero-dependency
receiver and you get a complete triage console (status, admin notes, replies)
backed by a durable JSON-lines store. Everything is structured JSON, so a human
**or an AI agent** can triage a report without re-deriving where the bug lives.

## How it works

```mermaid
flowchart LR
    subgraph app["Your app"]
        Pill["Floating bug pill"] --> Form["Comment-first form"] --> Cap["Screenshot / element / files"] --> Submit["Submit"]
    end
    subgraph srv["@overbug/server (self-hosted)"]
        Server["Report receiver"]
        Store[("JSON-lines store")]
        Admin["Kanban console"]
        Server --> Store
        Server --> Admin
    end
    Submit -->|"POST /api/reports"| Server
    Admin -->|"status + reply"| Mine["My feedback"]
    Mine -.->|"unread badge"| Pill
```

## Screenshots

The floating bug pill, the comment-first form, and the triage console:

![Floating bug pill](assets/pill.png)

![Comment-first form](assets/form.png)

![Add details](assets/details.png)

![My feedback threads](assets/threads.png)

![Admin kanban](assets/admin.png)

## Why Overbug

Most "report a bug" widgets capture a screenshot and text. That answers *what*
is broken but not *where*. Overbug answers *where*, exactly, in grep-able form,
and wraps it in a product a team can actually run:

- **A real form**, not just a capture: type, severity, title, comment, labels,
  attachments, and your email, with a comment-first layout and progressive
  disclosure so filing takes seconds.
- **Resolves** a tap up to the nearest interactive *or* identified ancestor.
- **Fingerprints** the element + a unique CSS selector with stable fallbacks.
- **Names the React component** (dev builds) via the fiber tree, best-effort.
- **Captures context**: screenshot, console, network timing, page info, DOM snapshot.
- **Lets the user annotate** (pen/arrow/box/text) before submitting.
- **Threads**: users see their reports, status, and your replies, with an unread
  badge on the pill.
- **Triage**: a three-column kanban board (open / reviewed / resolved) with bulk
  actions and reply templates.

## Humans and agents

Overbug is built for two audiences at once: the person who spots the bug and
the system (human or agent) that triages it.

### How a person uses it

**Filing (the tester)** is point-and-click. No console, no devtools.

- A small pill (a bug icon, by default) floats in a corner, isolated in a
  Shadow DOM so your site's styles can't break it.
- Click the pill -> a form opens (bottom sheet on mobile, floating card on
  desktop) -> describe the issue -> optionally add a screenshot (with a
  full-screen annotation editor), pick the broken element, or attach files ->
  **Send**. Done.
- The form is comment-first: the only required field is the description.
  Type, severity, title, labels, and email sit behind "Add details".
- A **My feedback** tab lists their reports with status (open / reviewed /
  resolved), your replies, and an unread badge on the pill.

**Reviewing (the developer / triager)** is just as point-and-click. A report
arrives already assembled, so a human sees everything at a glance:

- the **annotated screenshot** shows exactly what the tester saw and flagged;
- the **fingerprint** names the element (`tag`, `id`, `text`, the CSS `selector`,
  and the React `component` on dev builds) so it is findable in code;
- **`console` / `errors`** and **`network`** show what went wrong right before the report;
- the **`snapshot`** is the page state at capture time.

Read and triage reports in the self-host receiver's admin console (client-rendered,
so report data never touches the server HTML), or anywhere you route them: your
endpoint, an `onReport` handler, a tracker, or a ticket.

### How an agent uses it (optional)

Reports are structured JSON, not free text plus a screenshot, so an AI agent can
triage them without re-deriving *where* the bug lives:

- **`fingerprint`** names the exact element (`tag`, `id`, `text`, `selector`,
  React `component`) so the agent can locate it in code.
- **`console` / `errors`** surface the runtime errors that led up to the report.
- **`network`** shows the failing requests with timing.
- **`snapshot`** is a script-stripped DOM the agent can diff; `screenshot` and
  `annotations` are the visual evidence.
- **The store is machine-readable.** `@overbug/server` appends one JSON report
  per line to a JSONL file: an agent can tail it, parse each line, classify,
  dedupe, and file/route to your tracker. (The admin console is for humans; the
  JSONL and the REST API are the agent's interface.)
- **A REST API** for programmatic triage: `GET /api/reports` (list),
  `PATCH /api/reports/:id` (status + comment), `POST /api/reports/:id/replies`
  (reply). Full reference in [`docs/API.md`](docs/API.md#http-api-rest).
- **`onReport`** pipes the payload straight into your own pipeline (ticket bot,
  triage queue, vector store) without standing up the receiver.

That pairing is the point: a report a human reads at a glance *and* an agent acts
on with zero round-trips.

## The library is one script tag

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.5.1/cdn/overbug.global.js"></script>
<script>
  Overbug.init({
    endpoint: 'https://feedback.example.com',   // your Overbug server
    identity: { userId: '42', email: 'tester@example.com' },
  })
</script>
```

A floating bug pill appears. Clicking it opens the form.

## Install

Overbug ships as one pre-built IIFE bundle (exposes the global `Overbug`). Add
it two ways:

- **Script tag (zero dependencies):** load it from jsDelivr (above), or
- **Self-host:** vendor `packages/widget/dist/index.global.js` (or the tracked
  `cdn/overbug.global.js`) into your `public/` and reference it relatively.

The monorepo's scoped packages (`@overbug/core`, `@overbug/widget`, ...) are
internal to the repo; external adoption goes through the bundle.

For the complete setup walkthrough (configuration, the self-host
receiver, React integration, the report payload, security notes, and
troubleshooting), see [`docs/INSTALL.md`](docs/INSTALL.md). The per-package API
reference is in [`docs/API.md`](docs/API.md).

## Updating an existing install

Overbug ships a small, optional update helper that brings a self-hosted bundle
up to the latest release:

```bash
./update/update.sh /path/to/your-app/public/overbug.global.js
```

It detects the installed version, fetches the latest release, verifies it, and
replaces the file (keeping a `.bak`). The helper is completely separate from
the widget and server: an org that does not want the update capability can
delete the `update/` directory and Overbug keeps working unchanged. See
[`update/README.md`](update/README.md) and
[`docs/INSTALL.md`](docs/INSTALL.md#12-updating-an-existing-install).

## Packages

| Package | What it does |
| --- | --- |
| `@overbug/core` | Element capture: resolve + fingerprint + selector + React name |
| `@overbug/capture` | Screenshot, console taps, network timing, page context, snapshot |
| `@overbug/annotate` | Canvas annotation (serializable strokes) |
| `@overbug/widget` | The floating pill + full form (composes the above) |
| `@overbug/react` | `useOverbug` hook + `<Overbug>` component |
| `@overbug/server` | Zero-dep self-host receiver: REST API, JSON-lines store, triage console |

## Quick start

### Widget (script tag)

Load `@overbug/widget` as an IIFE (`dist/index.global.js`, zero deps) and call
`Overbug.init`. It mounts a floating bug pill that opens a comment-first form
with a capture toolbar (screenshot, element picker, attachments).

### Theming (palettes)

Five accent palettes are built in; pick one with `palette`:

![Overbug color palettes: rose, ocean, forest, amber, violet](assets/palettes.png)

| Palette | Accent | Hover | Soft |
| --- | --- | --- | --- |
| `rose` (default) | `#e11d48` | `#be123c` | `#ffe4e6` |
| `ocean` | `#0369a1` | `#075985` | `#e0f2fe` |
| `forest` | `#15803d` | `#166534` | `#dcfce7` |
| `amber` | `#f59e0b` | `#d97706` | `#fef3c7` |
| `violet` | `#6d28d9` | `#5b21b6` | `#ede9fe` |

```html
<script>
  Overbug.init({ endpoint: '...', palette: 'ocean' })
</script>
```

Every palette holds WCAG AA contrast for the text that sits on the accent.
The full config reference (position, identity, capture toggles, the deprecated
`color` override, and more) is in [`docs/INSTALL.md`](docs/INSTALL.md#2-configure).

### React

```tsx
import { Overbug } from '@overbug/react'

export function App() {
  return (
    <>
      <Overbug
        endpoint="/api"
        identity={{ userId: user.id, email: user.email }}
      />
      {/* your app */}
    </>
  )
}
```

### Self-host (server)

```bash
node packages/server/dist/cli.js 8080 ./reports.jsonl
```

The server exposes a REST API (`POST /api/reports`, `GET /api/reports`,
`GET/PATCH /api/reports/:id`, `POST /api/reports/:id/replies`, `GET /api/mine`,
`POST /api/mine/read`), a three-column kanban admin console at `/admin`, and
serves the widget bundle at `/widget.js` (set `OVERBUG_WIDGET=/path/to/index.global.js`).

Environment:

- `OVERBUG_TOKEN`: require a shared secret on POST (`Authorization: Bearer <token>`
  or the `x-overbug-token` header).
- `OVERBUG_ADMIN_TOKEN`: protect the admin console and triage/reply endpoints.
- `OVERBUG_RATE_LIMIT`: cap POSTs per minute per IP.
- `OVERBUG_CORS`: allowed origin (default `*`).

### The report payload

```ts
{
  version: '0.5.1',
  meta: { userId, email, role, qc },
  page: { url, referrer, userAgent, viewport, lang, timezone, timestamp },
  fingerprint: { tag, id, className, role, ariaLabel, text, selector, selectorFallbacks, component, context, resolved },
  type: 'bug', severity: 'medium', title: '...', message: '...',
  labels: [], email: '...', attachments: [],
  screenshot: '<data-url> | null',   // null if canvas tainted (cross-origin)
  network: [], console: [], errors: [],
  snapshot: '<redacted HTML>',
  annotations: [],
  clientId: '<idempotency key>'
}
```

### Stable selectors

Overbug prefers the most stable anchors first: `id` > `data-testid`/`data-test`
> `name` > `:nth-of-type`. For pinpoint reports, add a `data-testid` (or `id`)
to the elements you want testers to flag:

```html
<button data-testid="checkout-pay">Pay now</button>
```

Without an anchor, Overbug falls back to class-based `:nth-of-type`, which picks
up utility classes (Tailwind `bg-white`, `max-w-md`, ...) and can drift on the
next layout change.

## Security

Read `SECURITY.md` for the full trust model. Key points:

- **Zero runtime dependencies** across all packages (`@overbug/server` is Node
  stdlib only).
- The library is **read-only**; the only network surface is the widget's submit
  to an embedder-configured endpoint.
- **Everything captured is untrusted.** Treat snapshot/console/url as plain text,
  never `innerHTML`. The admin console is client-rendered and escapes every
  payload field before display.
- `page.url` and `referrer` are **token-redacted** before capture.
- Every commit passes typecheck + tests + build + `pnpm audit` (0 vulns).

### Security by design

- **Fail-closed admin auth.** The admin console and read/triage endpoints require
  `OVERBUG_ADMIN_TOKEN`; when it is unset they return 401 instead of opening up.
  The token is accepted only via `Authorization: Bearer` / `x-overbug-admin-token`
  (never a query string) and compared in constant time.
- **No SQL, no LLM surface.** The server is a zero-dependency Node receiver over
  a JSON-lines store, so there is no SQL/NoSQL injection or prompt-injection
  surface to exploit.
- **Escaping at the boundary.** Every report field (message, title, element
  fingerprint, screenshot, reply) is HTML-escaped before it reaches the admin
  DOM; the widget never sinks untrusted text into `innerHTML`.
- **CSPRNG identifiers.** Report and annotation IDs come from
  `crypto.randomUUID` / `crypto.getRandomValues`, never `Math.random` or a counter.
- **Rate limiting by default** (30 submits/min/IP, keyed on the socket address,
  not the spoofable `X-Forwarded-For`).
- **Scoped CORS.** Wildcard CORS is limited to the public submit/threads/widget
  endpoints; admin read/triage endpoints emit no `Access-Control-Allow-Origin`.
- **Security headers** on every response: `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, CSP, HSTS, `Permissions-Policy`, and
  `Cache-Control: no-store`.

### Security checks performed

Every release is preceded by a **security loop**: a fan-out of security agents
auditing the codebase against OWASP ASVS v4 L2, the API Security Top 10, and the
Web Top 10, with a builder closing every finding and the agents re-running until
all pass. The automated gate (`pnpm audit` + typecheck + test + build) runs on
every commit and in `release.sh`.

Surfaces audited and passing: XSS, prototype pollution, CSRF, CORS, security
headers, sensitive-data exposure, business logic, BOLA/BFLA, mass assignment,
rate limiting, and cryptography.

Known, documented limitation: Overbug has **no user store** (identity is
host-passthrough), so `/api/mine` scopes by a self-asserted `userId` under a
site-wide anti-abuse token. Hosts that need per-user privacy must supply their
own per-user auth. See `SECURITY.md`.

## Maintenance

CI (typecheck + test + build + audit) is the merge gate, not a human reviewer.
Dependabot auto-merges patch/minor and holds majors as "proposed". See
`CONTRIBUTING.md` for the full contract.

## Development

```bash
pnpm install --config.dangerouslyAllowAllBuilds=true
pnpm typecheck
pnpm test
pnpm build
pnpm audit
```

## License

[MIT](LICENSE)