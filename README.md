# Overbug

**Catch the bug where it lives.**

Turn a single tap into a complete, stable, AI-triage-ready bug report. Overbug is
a free, MIT-licensed, framework-agnostic capture toolkit for in-app bug reporting
and QA. You embed it in your site; a tester taps any element; Overbug resolves the
tap to the *meaningful* element, fingerprints it, captures context, and emits
structured JSON that a human **or an AI agent** can triage without re-deriving
where the bug lives.

![Overbug hero](assets/hero.png)

## Why Overbug

Most "report a bug" widgets capture a screenshot and text. That answers *what*
is broken but not *where*. Overbug answers *where*, exactly, in grep-able form:

- **Resolves** a tap up to the nearest interactive *or* identified ancestor.
- **Fingerprints** the element + a unique CSS selector with stable fallbacks.
- **Names the React component** (dev builds) via the fiber tree, best-effort.
- **Captures context**: screenshot, console, network timing, page info, DOM snapshot.
- **Lets the user annotate** (pen/arrow/box) before submitting.

![Element fingerprint](assets/capture.png)

## Humans and agents

Overbug is built for two audiences at once: the person who spots the bug and
the system (human or agent) that triages it.

### How a person uses it

Humans sit on both ends: filing the report, and reading what came in.

**Filing (the tester)** is point-and-click. No console, no devtools, no form.

- A small pill (**Report bug** by default) floats in a corner, isolated in a
  Shadow DOM so your site's styles can't break it.
- **`qc` mode (default):** click the pill -> elements highlight as you hover ->
  click the broken element -> an annotation canvas opens over a screenshot ->
  circle it (pen / arrow / box / text) -> **Submit**. Done.
- **`simple` mode:** click the pill -> the report is captured and submitted
  immediately. No selection, no annotation.

**Reviewing (the developer / triager)** is just as point-and-click. A report
arrives already assembled, so a human sees everything at a glance, without
re-deriving "which element is this?":

- the **annotated screenshot** shows exactly what the tester saw and flagged;
- the **fingerprint** names the element (`tag`, `id`, `text`, the CSS `selector`,
  and the React `component` on dev builds) so it is findable in code;
- **`console` / `errors`** and **`network`** show what went wrong right before the report;
- the **`snapshot`** is the page state at capture time.

Read reports in the self-host receiver's admin view (HTML-escaped), or anywhere
you route them: your endpoint, an `onReport` handler, a tracker, or a ticket.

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
  dedupe, and file/route to your tracker. (The escaped HTML admin view is for
  humans; the JSONL is the agent's interface.)
- **`onReport`** pipes the payload straight into your own pipeline (ticket bot,
  triage queue, vector store) without standing up the receiver.

That pairing is the point: a report a human reads at a glance *and* an agent acts
on with zero round-trips.

## The library is one script tag

```html
<script src="https://cdn.jsdelivr.net/gh/jaykgimple/overbug@v0.1.1/cdn/overbug.global.js"></script>
<script>
  Overbug.init({
    endpoint: 'https://you.example/api/report',
    identity: { userId: '42', email: 'tester@example.com', qc: true },
    mode: 'qc',
  })
</script>
```

A floating pill appears. Clicking it arms element selection.

## Install

Overbug ships as one pre-built IIFE bundle (exposes the global `Overbug`). Add
it two ways:

- **Script tag (zero dependencies):** load it from jsDelivr (above), or
- **Self-host:** vendor `packages/widget/dist/index.global.js` (or the tracked
  `cdn/overbug.global.js`) into your `public/` and reference it relatively.

This is the path the Bookbrary integration uses. The monorepo's scoped packages
(`@overbug/core`, `@overbug/widget`, ...) are internal to the repo; external
adoption goes through the bundle.

For the complete setup walkthrough (modes, configuration, the self-host
receiver, React integration, the report payload, security notes, and
troubleshooting), see [`docs/INSTALL.md`](docs/INSTALL.md). The per-package API
reference is in [`docs/API.md`](docs/API.md).

## Packages

| Package | What it does |
| --- | --- |
| `@overbug/core` | Element capture: resolve + fingerprint + selector + React name |
| `@overbug/capture` | Screenshot, console taps, network timing, page context, snapshot |
| `@overbug/annotate` | Canvas annotation (serializable strokes) |
| `@overbug/widget` | The floating pill (composes the above) |
| `@overbug/react` | `useOverbug` hook + `<Overbug>` component |
| `@overbug/server` | Zero-dep self-host receiver + JSON-lines store + admin view |

## Quick start

### Widget (script tag)

Load `@overbug/widget` as an IIFE (`dist/index.global.js`, ~20 KB, zero deps) and
call `Overbug.init`. Two modes:

- `mode: 'simple'` — capture the page and submit immediately.
- `mode: 'qc'` — select an element, annotate, then submit (default).

### React

```tsx
import { Overbug } from '@overbug/react'

export function App() {
  return (
    <>
      <Overbug
        endpoint="/api/report"
        identity={{ userId: user.id, email: user.email, qc: true }}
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

POST reports to it; browse them at `http://localhost:8080`. Set `OVERBUG_TOKEN`
to require a shared secret (`Authorization: Bearer <token>` or the
`x-overbug-token` header) on both POST and the admin view, and
`OVERBUG_RATE_LIMIT` to cap POSTs per minute per IP.

### The report payload

```ts
{
  version: '0.1.0',
  meta: { userId, email, role, qc },
  page: { url, referrer, userAgent, viewport, lang, timezone, timestamp },
  fingerprint: { tag, id, className, role, ariaLabel, text, selector, selectorFallbacks, component, context, resolved },
  screenshot: '<data-url> | null',   // null if canvas tainted (cross-origin)
  network: [], console: [], errors: [],
  snapshot: '<redacted HTML>',
  annotations: []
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
  never `innerHTML`.
- `page.url` and `referrer` are **token-redacted** before capture.
- Every commit passes typecheck + tests + build + `pnpm audit` (0 vulns).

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
