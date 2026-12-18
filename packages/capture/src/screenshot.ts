/** Best-effort zero-dependency screenshot via SVG `<foreignObject>` -> canvas.
 *
 *  HONEST CAVEAT: a cross-origin `<img>` or web font inside the captured node
 *  "taints" the canvas and makes `toDataURL` throw a SecurityError. We catch it
 *  and return `null` rather than fabricate a broken PNG. For pixel-perfect,
 *  cross-origin-safe screenshots, an embedder can pair this with a server-side
 *  headless capture; in the browser this is the pragmatic zero-dep ceiling. */

export interface ScreenshotOptions {
  width?: number
  height?: number
  scale?: number
  backgroundColor?: string
  /** CSS selectors to hide (visibility:hidden) in the rendered image. */
  redact?: string[]
}

const NS_SVG = 'http://www.w3.org/2000/svg'
const NS_XHTML = 'http://www.w3.org/1999/xhtml'

/** Inline computed styles into an equivalent clone so the SVG render matches the
 *  live node without reading the page stylesheet. */
function inlineComputedStyles(clone: Element, src: Element): void {
  const win = src.ownerDocument.defaultView
  if (!win) return
  const srcAll: Element[] = [src, ...Array.from(src.querySelectorAll('*'))]
  const cloneAll: Element[] = [clone, ...Array.from(clone.querySelectorAll('*'))]
  const len = Math.max(srcAll.length, cloneAll.length)
  for (let i = 0; i < len; i++) {
    const from = srcAll[i]
    const to = cloneAll[i]
    if (!from || !to) continue
    let cs: CSSStyleDeclaration
    try {
      cs = win.getComputedStyle(from)
    } catch {
      continue
    }
    const style = (to as HTMLElement).style
    for (let k = 0; k < cs.length; k++) {
      const prop = cs.item(k)
      if (!prop) continue
      style.setProperty(prop, cs.getPropertyValue(prop))
    }
  }
}

export async function screenshotNode(
  node: Element,
  opts: ScreenshotOptions = {},
): Promise<string | null> {
  const scale = opts.scale ?? 1
  const rect = node.getBoundingClientRect()
  const width = Math.max(1, Math.round((opts.width ?? rect.width) * scale))
  const height = Math.max(1, Math.round((opts.height ?? rect.height) * scale))

  const clone = node.cloneNode(true) as Element
  inlineComputedStyles(clone, node)

  if (opts.redact?.length) {
    const redacted = [clone, ...Array.from(clone.querySelectorAll('*'))]
    for (const el of redacted) {
      for (const s of opts.redact) {
        try { if (el.matches(s)) (el as HTMLElement).style.visibility = 'hidden' } catch { /* skip */ }
      }
    }
  }

  const svg = document.createElementNS(NS_SVG, 'svg')
  svg.setAttribute('xmlns', NS_SVG)
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)

  const foreignObject = document.createElementNS(NS_SVG, 'foreignObject')
  foreignObject.setAttribute('width', '100%')
  foreignObject.setAttribute('height', '100%')
  const wrapper = document.createElementNS(NS_XHTML, 'div')
  if (opts.backgroundColor) wrapper.style.backgroundColor = opts.backgroundColor
  wrapper.appendChild(clone)
  foreignObject.appendChild(wrapper)
  svg.appendChild(foreignObject)

  const serializer = new XMLSerializer()
  const svgString = serializer.serializeToString(svg)

  return await new Promise<string | null>((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(null)
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null) // tainted (cross-origin image / font)
      }
    }
    img.onerror = () => resolve(null)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString)
  })
}

export function screenshotPage(opts: ScreenshotOptions = {}): Promise<string | null> {
  return screenshotNode(document.documentElement, opts)
}

/** Capture just the visible viewport (what the user is currently looking at) as
 *  a PNG. Renders the full page then crops to the viewport rect. Best-effort:
 *  returns `null` on taint (cross-origin content). Used by the annotate layer so
 *  QC gets context around the target, not only the element's tight rect (which
 *  can be a few dozen px for a nav link or logo). */
export function screenshotViewport(opts: ScreenshotOptions = {}): Promise<string | null> {
  const win = (globalThis as unknown as { window?: Window }).window
  const vw = Math.floor(win?.innerWidth || 800)
  const vh = Math.floor(win?.innerHeight || 600)
  const sx = Math.floor(win?.scrollX || 0)
  const sy = Math.floor(win?.scrollY || 0)
  return screenshotPage(opts).then((page) => {
    if (!page) return null
    return new Promise<string | null>((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const w = Math.max(1, Math.min(vw, img.naturalWidth - sx))
          const h = Math.max(1, Math.min(vh, img.naturalHeight - sy))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolve(null)
          ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h)
          resolve(canvas.toDataURL('image/png'))
        } catch {
          resolve(null)
        }
      }
      img.onerror = () => resolve(null)
      img.src = page
    })
  })
}
