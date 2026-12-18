/** Redacted DOM snapshot (HTML) of an element or the whole page, for AI triage.
 *
 *  SECURITY POSTURE (be precise): this REDACTS live content - it removes
 *  `<script>` (including inside `<template>`), `javascript:`/`vbscript:`/
 *  `data:text/html` URLs on link/embed attributes, and inline `on*` handlers -
 *  so the snapshot is far safer to hand to an agent or render into a sandboxed
 *  context. It is NOT a strict DOM sanitizer: DO NOT trust it into a privileged
 *  `innerHTML` context. Always treat the output as untrusted text. */

export interface SnapshotOptions {
  maxLength?: number
  stripScripts?: boolean
  stripEventHandlers?: boolean
  /** CSS selectors to remove from the snapshot (best effort, simple selectors). */
  redact?: string[]
}

const ON_ATTR = /^on/i
const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'data', 'poster'])
const DANGEROUS_SCHEME = /^\s*(javascript|vbscript|data\s*:\s*text\/html)/i

/** Depth-first element collection that also descends into `<template>.content`,
 *  which `querySelectorAll` alone does not traverse. */
function descendants(root: ParentNode): Element[] {
  const out: Element[] = []
  const walk = (node: ParentNode) => {
    for (const child of Array.from(node.children)) {
      out.push(child)
      walk(child)
      if (child.tagName.toLowerCase() === 'template') {
        const tpl = child as HTMLTemplateElement
        if (tpl.content) walk(tpl.content)
      }
    }
  }
  walk(root)
  return out
}

export function domSnapshot(node?: Element, opts: SnapshotOptions = {}): string {
  const src = node ?? document.body ?? document.documentElement
  const clone = src.cloneNode(true) as Element
  const all = [clone, ...descendants(clone)]

  const redacted = opts.redact ?? []
  const matchesRedact = (el: Element): boolean => {
    for (const s of redacted) {
      try { if (el.matches(s)) return true } catch { /* invalid selector, skip */ }
    }
    return false
  }

  for (const el of all) {
    if (opts.stripScripts && el.tagName.toLowerCase() === 'script') {
      el.remove()
      continue
    }
    if (matchesRedact(el)) {
      el.remove()
      continue
    }
    // Mask sensitive input values (passwords, emails, phone, card numbers).
    if (el.tagName.toLowerCase() === 'input' && el.hasAttribute('value')) {
      const type = (el.getAttribute('type') || 'text').toLowerCase()
      const ac = (el.getAttribute('autocomplete') || '').toLowerCase()
      if (type === 'password' || type === 'email' || type === 'tel' || type === 'number' || ac === 'email' || ac.startsWith('cc-')) {
        el.setAttribute('value', '\u2022\u2022\u2022')
      }
    }
    for (const a of Array.from(el.attributes)) {
      const name = a.name.toLowerCase()
      if (opts.stripEventHandlers && ON_ATTR.test(name)) {
        el.removeAttribute(a.name)
      } else if (opts.stripScripts && URL_ATTRS.has(name) && DANGEROUS_SCHEME.test(a.value)) {
        el.removeAttribute(a.name)
      }
    }
  }

  let html = clone.outerHTML ?? clone.textContent ?? ''
  if (opts.maxLength && html.length > opts.maxLength) {
    html = html.slice(0, opts.maxLength)
  }
  return html
}
