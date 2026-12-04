/**
 * @pinscribe/core  -  `resolve`
 *
 * Turn a raw tap / DOM node into the *meaningful* element on the page.
 *
 * When a user taps a bare text node or a decorative `<span>` sitting inside a
 * button or link, the browser reports that exact child. Fixing a bug from the
 * inner label is useless  -  you want the button, its id/class/href, and its
 * handler. `resolveTarget` climbs the tree and stops at the first node that is
 * either *interactive* (a control, link, role, tabbable element) or *identified*
 * (carries an id / class / test-id), so a button's label resolves to the button.
 * This is the behaviour that makes a mobile tap actually useful for bug-fixing.
 */

export interface ResolveOptions {
  /** Max ancestors to climb before giving up and returning the original node. Default 8. */
  depth?: number
}

const DEFAULT_DEPTH = 8

/** Tags that are intrinsically interactive regardless of attributes. */
const INTERACTIVE_TAGS = new Set([
  'button', 'a', 'input', 'select', 'textarea', 'label', 'summary', 'option',
  'audio', 'video', 'details', 'iframe',
])

/** ARIA roles that imply an actionable widget. */
const INTERACTIVE_ROLES =
  /^(button|link|tab|menuitem|menuitemcheckbox|menuitemradio|checkbox|radio|switch|slider|textbox|searchbox|combobox|listbox|option|treeitem|spinbutton|progressbar|scrollbar)$/

/** A node is "skippable" (decorative / not a real target). */
export function isSkippable(el: Element): boolean {
  if (el.hasAttribute('aria-hidden') && el.getAttribute('aria-hidden') !== 'false') return true
  if (el.hasAttribute('inert')) return true
  if (el.hasAttribute('disabled')) return true
  const style = (el as HTMLElement).style
  if (style && style.pointerEvents === 'none') return true
  return false
}

/** True if the element is an actionable control, link, role, or tabbable node. */
export function isInteractive(el: Element): boolean {
  if (isSkippable(el)) return false
  const tag = el.tagName.toLowerCase()
  if (INTERACTIVE_TAGS.has(tag)) return true
  const role = el.getAttribute('role')
  if (role && INTERACTIVE_ROLES.test(role)) return true
  if (el.hasAttribute('tabindex') || el.hasAttribute('contenteditable')) return true
  if (el.hasAttribute('onclick') || el.hasAttribute('href')) return true
  return false
}

/** True if the element carries a stable identity (id / class / test-id). */
export function hasIdentity(el: Element): boolean {
  if (el.id) return true
  if (cssClass(el) !== null) return true
  if (el.hasAttribute('data-testid') || el.hasAttribute('data-test') || el.hasAttribute('data-cy')) return true
  return false
}

/** Read an element's class attribute safely (SVGElement.className is not a string). */
function cssClass(el: Element): string | null {
  const cls = el.getAttribute('class')
  return cls && cls.trim() ? cls.trim() : null
}

/**
 * Climb from `el` to the nearest interactive-or-identified ancestor. Falls back
 * to the original node if nothing better is found within `depth` steps.
 */
export function resolveTarget(el: Element, opts: ResolveOptions = {}): Element {
  const depth = opts.depth ?? DEFAULT_DEPTH
  let node: Element | null = el
  let step = 0
  while (node && node.parentElement && step < depth) {
    if (isInteractive(node) || hasIdentity(node)) return node
    node = node.parentElement
    step++
  }
  return el
}
