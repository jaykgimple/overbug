/**
 * @pinscribe/core  -  `fingerprint`
 *
 * The unified element fingerprint: one structured object that describes *exactly
 * which element the user meant*, so a human triager or an AI agent can act on it
 * without re-deriving location. This is the payload that makes a bug report
 * fixable  -  not just "something is broken" but "this button, here, described in
 * a stable, greppable way."
 */

import { resolveTarget, isSkippable } from './resolve'
import { cssPath, cssPathFallbacks, classes } from './selector'
import { reactComponentName } from './component'

export interface ContextNode {
  tag: string
  id: string | null
  className: string | null
}

/** SECURITY: every string field below is attacker-influenceable DOM data (tag,
 *  id, class, text, aria-label, title, href, component name). Treat all of it
 *  as untrusted plain data: HTML-escape before rendering and use
 *  textContent/createTextNode  -  NEVER interpolate into innerHTML. The library
 *  itself never writes to the DOM, so the XSS trust boundary is the consumer's. */
export interface ElementFingerprint {
  /** Lowercase tag name, e.g. "button". */
  tag: string
  id: string | null
  className: string | null
  role: string | null
  ariaLabel: string | null
  title: string | null
  /** Visible text, collapsed + capped (never a full DOM dump). */
  text: string
  testId: string | null
  href: string | null
  inputType: string | null
  name: string | null
  /** Primary unique CSS selector. */
  selector: string
  /** Alternative selectors (most-stable first), in case the primary drifts. */
  selectorFallbacks: string[]
  /** Owning React component name, best-effort (dev builds only). */
  component: string | null
  /** Ancestor tag/id/class context (up to `contextMax`), for "where is this". */
  context: ContextNode[]
  /** True if the original node was non-interactive and resolution climbed to an ancestor. */
  resolved: boolean
}

export interface FingerprintOptions {
  resolveDepth?: number
  textMax?: number
  classMax?: number
  contextMax?: number
}

const DEFAULTS = { resolveDepth: 8, textMax: 240, classMax: 600, contextMax: 6 } as const

function attr(el: Element, name: string): string | null {
  return el.getAttribute(name)
}

function cappedText(el: Element | null, max: number): string {
  const raw = (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
  return raw.slice(0, max)
}

function classOf(el: Element, max: number): string | null {
  const cls = el.getAttribute('class')
  return cls && cls.trim() ? cls.trim().slice(0, max) : null
}

function ancestorContext(el: Element, max: number): ContextNode[] {
  const out: ContextNode[] = []
  let node = el.parentElement
  let depth = 0
  while (node && depth < max) {
    out.push({ tag: node.tagName.toLowerCase(), id: node.getAttribute('id'), className: classOf(node, 80) })
    node = node.parentElement
    depth++
  }
  return out
}

/** Describe the element the user meant, resolving a raw tap up to a meaningful ancestor. */
export function fingerprint(el: Element, opts: FingerprintOptions = {}): ElementFingerprint {
  const o = { ...DEFAULTS, ...opts }
  const target = isSkippable(el) ? el : resolveTarget(el, { depth: o.resolveDepth })
  return {
    tag: target.tagName.toLowerCase(),
    id: target.getAttribute('id'),
    className: classOf(target, o.classMax),
    role: attr(target, 'role'),
    ariaLabel: attr(target, 'aria-label'),
    title: attr(target, 'title'),
    text: cappedText(target, o.textMax),
    testId: attr(target, 'data-testid') ?? attr(target, 'data-test') ?? attr(target, 'data-cy'),
    href: attr(target, 'href'),
    inputType: attr(target, 'type'),
    name: attr(target, 'name'),
    selector: cssPath(target),
    selectorFallbacks: cssPathFallbacks(target),
    component: reactComponentName(target),
    context: ancestorContext(target, o.contextMax),
    resolved: target !== el,
  }
}

/** Alias for readability: `describe(el)` reads as "describe this element". */
export const describe = fingerprint

/** A short, human- and agent-readable one-liner for a summary chip. */
export function elementLabel(f: ElementFingerprint): string {
  const cls = f.className ? classes({ getAttribute: () => f.className } as unknown as Element)[0] : null
  const key = f.component || f.id ? (f.component ? f.component : `#${f.id}`) : cls ? `.${cls}` : f.tag
  const label = (f.ariaLabel || f.text).slice(0, 60)
  return label ? `${key} "${label}"` : key
}
