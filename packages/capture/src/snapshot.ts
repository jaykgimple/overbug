/** Serialized DOM snapshot (HTML) of an element or the whole page. Useful for AI
 *  triage. Optional stripping of scripts and inline `on*` handlers keeps the
 *  snapshot safe to re-render or to hand to an agent. */

export interface SnapshotOptions {
  maxLength?: number
  stripScripts?: boolean
  stripEventHandlers?: boolean
}

const ON_ATTR = /^on/i

export function domSnapshot(node?: Element, opts: SnapshotOptions = {}): string {
  const src = node ?? document.body ?? document.documentElement
  const clone = src.cloneNode(true) as Element

  if (opts.stripScripts) {
    for (const s of Array.from(clone.querySelectorAll('script'))) s.remove()
  }

  if (opts.stripEventHandlers) {
    const all: Element[] = [clone, ...Array.from(clone.querySelectorAll('*'))]
    for (const el of all) {
      for (const a of Array.from(el.attributes)) {
        if (ON_ATTR.test(a.name)) el.removeAttribute(a.name)
      }
    }
  }

  let html = clone.outerHTML ?? clone.textContent ?? ''
  if (opts.maxLength && html.length > opts.maxLength) {
    html = html.slice(0, opts.maxLength)
  }
  return html
}
