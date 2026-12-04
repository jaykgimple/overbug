# Overbug

**Catch the bug where it lives.**

Turn a single tap into a complete, stable, AI-triage-ready element fingerprint.

Overbug is a free, open-source (MIT), framework-agnostic library for in-app
bug reporting and QA capture. You embed it in your site; a tester taps any
element; Overbug resolves the tap to the *meaningful* element (a button's
label resolves to the button), fingerprints it, and emits structured JSON that a
human **or an AI agent** can triage without re-deriving where the bug lives.

![Overbug hero](assets/hero.png)

## Why Overbug

Most "report a bug" widgets capture a screenshot and text. That answers *what*
is broken but not *where*  -  someone still has to find the element. Overbug
answers *where*, exactly, in grep-able form:

- **Resolves** a tap up to the nearest interactive *or* identified ancestor (so
  a mobile tap on the text inside a button reports the button, its `id`/`href`).
- **Fingerprints** the element: tag, id, class, role, `aria-label`, title, text,
  `data-testid`, href, input type, name, plus a **unique CSS selector** with
  stable fallbacks.
- **Names the React component** (dev builds) via the fiber tree  -  best-effort,
  so a report reads "the `SaveButton` component", not "some `<button>`".
- **Never writes to the DOM, never calls the network**  -  it's pure capture.

![Element fingerprint](assets/capture.png)

## Packages (monorepo)

| Package | What it does | Status |
| --- | --- | --- |
| `@overbug/core` | Element capture: resolve + fingerprint + selector + component name | ✅ shipped here |
| `@overbug/capture` | Screenshot + console-log + browser context | 🔜 next |
| `@overbug/annotate` | Canvas pen/arrow/box/text annotation | 🔜 |
| `@overbug/widget` | Framework-agnostic floating pill (simple ↔ QC mode) | 🔜 |
| `@overbug/react` | Thin React/Next adapter | 🔜 |
| `@overbug/server` | Optional self-host receiver + admin console | 🔜 |

## Install

```bash
npm install @overbug/core
# or
pnpm add @overbug/core
```

## Quick start

`@overbug/core` is zero-dependency and framework-agnostic. It reads the DOM
and returns data:

```ts
import { fingerprint, elementLabel } from '@overbug/core'

document.addEventListener('click', (event) => {
  const el = event.target as Element
  const fp = fingerprint(el)          // resolves the tap + fingerprints it

  console.log(elementLabel(fp))       // SaveButton#save "Save changes"
  console.log(fp.selector)            // button#save
  console.log(fp.component)           // "SaveButton" (dev builds)

  // send fp to your endpoint for a human OR an AI agent to triage
})
```

The `ElementFingerprint` shape:

```ts
{
  tag: 'button', id: 'save', className: 'btn primary', role: null,
  ariaLabel: 'Save changes', title: null, text: 'Save changes',
  testId: null, href: null, inputType: 'submit', name: null,
  selector: 'button#save',
  selectorFallbacks: ['#save', 'button', '...'],
  component: 'SaveButton',
  context: [{ tag: 'form', id: null, className: 'auth' }, ...],
  resolved: true,        // true when the tap climbed to an ancestor
}
```

### API

- `fingerprint(el, opts?)` / `describe(el)`  -  resolve + fingerprint an element.
- `resolveTarget(el, opts?)`  -  climb to the nearest interactive/identified node.
- `isInteractive(el)`, `hasIdentity(el)`, `isSkippable(el)`  -  predicates.
- `cssPath(el)`  -  unique CSS selector; `cssPathFallbacks(el)`  -  stable alternates.
- `reactComponentName(el)`  -  best-effort owning React component name.
- `elementLabel(fp)`  -  short human/agent-readable summary.

## Honest caveats (read these)

- **React component names are dev-only.** They come from the undocumented
  `__reactFiber$` internal, which is minified in production and may be removed by
  a future React version. Treat it as optional enrichment, never correctness.
- **Selectors favour stability over fidelity.** Dynamic/`.hashed` class names
  (CSS Modules, styled-components) are never relied on; `id` and `data-testid`
  anchors win.
- **The lib reads the DOM, not your data.** It captures metadata (tag, class,
  text, attribute)  -  never a full DOM dump, never cookies/localStorage, never
  the network.

## Security

`@overbug/core` has **zero runtime dependencies** (dev-only test/build tooling).
Every read is wrapped defensively, CSS values are escaped before selector
construction, and there is no `eval`, `innerHTML`, `querySelector`, or network
surface. Each commit passes `npm audit`, typecheck, and a dedicated security
review.

> **Trust boundary (read this if you render results):** every field on
> `ElementFingerprint` is attacker-influenceable DOM data. Treat it as untrusted
> plain data  -  HTML-escape before rendering and use `textContent` /
> `createTextNode`, never interpolate into `innerHTML`.

The widget's DOM `snapshot` is **redacted** (scripts, `javascript:` URLs, inline
handlers removed) but is **not** a strict sanitizer  -  never `innerHTML` it into a
privileged context. `page.url` and `referrer` are token-redacted before they're
captured so session tokens don't leak into reports.

## Development

```bash
pnpm install
pnpm test         # vitest suite
pnpm typecheck    # tsc --noEmit (strict)
pnpm build        # turborepo build (dual ESM/CJS + d.ts)
```

## License

[MIT](LICENSE)
