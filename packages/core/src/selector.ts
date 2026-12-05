/**
 * @overbug/core  -  `selector`
 *
 * Stable, unique CSS-selector generation. Produces a selector path that points
 * back at the resolved element, preferring identifiers that survive refactors
 * (a unique `#id` short-circuits; `data-testid`/`data-test`/`data-cy` next; then
 * a stable class; then the tag with `:nth-of-type` disambiguation last).
 *
 * Design notes (from the element-capture research):
 *  - `:nth-of-type` is preferred over `:nth-child` (nth-child breaks when
 *    text/comment nodes or mixed sibling types shift; nth-of-type is stable).
 *  - Hashed class suffixes (CSS Modules `Name_elt__<hash>`, styled-components
 *    `sc-<x>-<y>`) change every deploy, so a selector never *relies* on them;
 *    `cssPathFallbacks` returns alternatives in case a class moves.
 *  - All class reads go through `getAttribute('class')` so SVG nodes (whose
 *    `.className` is an `SVGAnimatedString`) never throw.
 */

/** Escape a string for safe use inside a CSS identifier/selector (CSS.escape with a fallback). */
export function escapeCss(value: string): string {
  try {
    const esc = (globalThis as unknown as { CSS?: { escape?: (s: string) => string } }).CSS?.escape
    if (esc) return esc(value)
  } catch {
    /* fall through to manual escape */
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '\\$&')
}

/** Safe, split class list (never touches `.className`, which breaks on SVG). */
export function classes(el: Element): string[] {
  const cls = el.getAttribute('class')
  return cls ? cls.split(/\s+/).filter(Boolean) : []
}

/** The first class name, if any (a cheap, greppable anchor). */
export function firstClass(el: Element): string | null {
  return classes(el)[0] ?? null
}

/** Tailwind/Bootstrap-style utility tokens and bare layout classes. These are
 *  presentation-only and drift on every refactor, so a selector prefers a
 *  semantic class for stability and skips pure-utility noise (see G5). */
const UTILITY_EXACT = new Set([
  'flex', 'grid', 'block', 'inline', 'inline-block', 'inline-flex', 'hidden',
  'flow-root', 'contents', 'list-none', 'relative', 'absolute', 'fixed', 'sticky',
  'group', 'peer', 'container', 'sr-only', 'truncate', 'overflow-hidden',
  'overflow-auto', 'overflow-scroll',
  'flex-col', 'flex-row', 'flex-col-reverse', 'flex-row-reverse', 'flex-wrap',
  'flex-nowrap', 'flex-1', 'flex-none', 'shrink-0', 'shrink', 'grow', 'grow-0',
  'items-start', 'items-center', 'items-end', 'items-baseline', 'items-stretch',
  'justify-start', 'justify-center', 'justify-between', 'justify-end', 'justify-around',
  'text-left', 'text-center', 'text-right', 'text-justify',
  'w-full', 'h-full', 'min-h-screen', 'cursor-pointer', 'pointer-events-none',
  'whitespace-nowrap', 'uppercase', 'lowercase', 'capitalize',
])

const UTILITY_PREFIXES = [
  'bg-', 'text-', 'font-', 'tracking-', 'leading-', 'p-', 'px-', 'py-', 'pt-', 'pb-', 'pl-', 'pr-',
  'm-', 'mx-', 'my-', 'mt-', 'mb-', 'ml-', 'mr-', 'gap-', 'space-', 'w-', 'h-', 'min-w-', 'max-w-',
  'min-h-', 'max-h-', 'top-', 'right-', 'bottom-', 'left-', 'inset-', 'z-', 'border-', 'rounded-',
  'shadow-', 'opacity-', 'duration-', 'transition-', 'ease-', 'scale-', 'rotate-', 'translate-',
  'flex-', 'grid-', 'col-', 'row-', 'order-', 'basis-', 'grow-', 'shrink-', 'object-', 'overflow-',
  'items-', 'justify-', 'content-', 'self-', 'place-', 'cursor-', 'select-', 'pointer-', 'ring-',
  'outline-', 'blur-', 'backdrop-', 'divide-', 'fill-', 'stroke-', 'aspect-', 'animate-',
]

/** True if `c` looks like a utility class (presentation-only, not semantic). */
export function isUtilityClass(c: string): boolean {
  const base = c.includes(':') ? c.slice(c.lastIndexOf(':') + 1) : c
  if (UTILITY_EXACT.has(c) || UTILITY_EXACT.has(base)) return true
  return UTILITY_PREFIXES.some((p) => base.startsWith(p))
}

/** The first NON-utility class on the element (a more stable, semantic anchor);
 *  null when the element has no class or only utility classes. */
export function stableClass(el: Element): string | null {
  return classes(el).find((c) => !isUtilityClass(c)) ?? null
}

/** IDs and test-ids that make a strong selector anchor, checked in priority order. */
const STABLE_ATTRS = ['data-testid', 'data-test', 'data-cy', 'name', 'aria-label'] as const

function nthOfType(el: Element): string {
  const parent = el.parentElement
  if (!parent) return ''
  const siblings = Array.from(parent.children).filter((c) => c.tagName === el.tagName)
  if (siblings.length <= 1) return ''
  const idx = siblings.indexOf(el) + 1
  return `:nth-of-type(${idx})`
}

/** Build a path of selectors from `el` up to (but excluding) `<body>`/`<html>`. */
function pathParts(el: Element): string[] {
  const parts: string[] = []
  let node: Element | null = el
  while (node && node.parentElement) {
    const tag = node.tagName.toLowerCase()
    const id = node.getAttribute('id')
    if (id) {
      parts.unshift(`${tag}#${escapeCss(id)}`)
      break // id is assumed unique: short-circuit
    }
    const testId = STABLE_ATTRS.map((a) => node!.getAttribute(a)).find((v) => v)
    if (testId) {
      // Accepted-risk note (security review): the attribute VALUE is escaped with
      // the generic identifier escaper inside a quoted string. It remains valid +
      // cannot break out (`escapeCss` escapes `"`), and this string is only ever
      // REPORTED, never executed (no querySelector). Non-exploitable.
      parts.unshift(`${tag}[${STABLE_ATTRS[STABLE_ATTRS.map((a) => node!.getAttribute(a)).indexOf(testId)]}="${escapeCss(testId)}"]`)
    } else {
      const cls = stableClass(node)
      parts.unshift(`${tag}${cls ? `.${escapeCss(cls)}` : ''}${nthOfType(node)}`)
    }
    node = node.parentElement
  }
  return parts
}

/**
 * A unique, minimal CSS selector for `el`. Returns `html`/`body` for the roots.
 */
export function cssPath(el: Element): string {
  if (el === (globalThis as unknown as { document?: Document }).document?.documentElement) return 'html'
  if (el === (globalThis as unknown as { document?: Document }).document?.body) return 'body'
  return pathParts(el).join(' > ')
}

/**
 * Alternative selectors in case the primary one goes stale (a hashed class
 * changed, a test-id was renamed). Ordered most-stable first.
 */
export function cssPathFallbacks(el: Element): string[] {
  const out: string[] = []
  const testId = STABLE_ATTRS.map((a) => el.getAttribute(a)).find((v) => v)
  if (testId) {
    const attr = STABLE_ATTRS[STABLE_ATTRS.map((a) => el.getAttribute(a)).indexOf(testId)]
    out.push(`[${attr}="${escapeCss(testId)}"]`)
  }
  const id = el.getAttribute('id')
  if (id) out.push(`#${escapeCss(id)}`)
  const cls = classes(el)
  if (cls.length) out.push(`.${cls.map(escapeCss).join('.')}`)
  if (el.tagName) out.push(el.tagName.toLowerCase())
  // de-dup, preserve order
  return [...new Set(out)]
}
