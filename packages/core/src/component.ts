/**
 * @pinscribe/core  -  `component`
 *
 * Best-effort React owning-component name. Walks the React internal fiber tree
 * (the `__reactFiber$*` key attached to each host DOM node) upward past host
 * elements to the nearest function/class component and returns its
 * `displayName` || `name`.
 *
 * Honesty about this technique:
 *  - It reads an UNDOCUMENTED React internal. React's versioning policy offers
 *    no stability warranty, and a future flag (`enableInternalInstanceMap`)
 *    could move the fiber off the DOM node entirely.
 *  - In PRODUCTION builds component names are minified (e.g. `Hc`, `qv`) and
 *    `displayName` is usually absent, so expect a real name in development and
 *    a minified or null result in production.
 *  - It is treated as OPTIONAL enrichment: wrapped in try/catch, never relied on
 *    for correctness, and safe to degrade to `null`.
 */

/** Find the `__reactFiber$<suffix>` key on a host node (suffix regenerates per load). */
function fiberKey(el: Element): string | null {
  const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'))
  return key ?? null
}

interface FiberLike {
  type?: unknown
  return?: FiberLike | null
}

function nameOfFn(fn: { displayName?: string; name?: string }): string | null {
  const n = fn.displayName || fn.name
  if (n && n !== 'Unknown' && n !== '') return n
  return null
}

function typeName(type: unknown): string | null {
  if (typeof type === 'function') {
    const n = nameOfFn(type as { displayName?: string; name?: string })
    if (n) return n
    // forwardRef / memo: type is a wrapper whose `.render` is the real fn
    const render = (type as { render?: unknown }).render
    if (typeof render === 'function') return nameOfFn(render as { displayName?: string; name?: string })
  }
  return null
}

function fiberTypeName(fiber: FiberLike | null | undefined, depth: number): string | null {
  if (!fiber || depth > 16) return null
  const t = fiber.type
  if (typeof t === 'string') {
    // host element ('div', 'button')  -  keep climbing to the owning component
    return fiberTypeName(fiber.return, depth + 1)
  }
  if (t && typeof t === 'object') {
    const name = typeName((t as { type?: unknown }).type)
    if (name) return name
  }
  const name = typeName(t)
  if (name) return name
  return fiberTypeName(fiber.return, depth + 1)
}

/**
 * Best-effort React component name owning `el`, or `null` when unavailable
 * (non-React app, production build, or a React version that moved the fiber).
 */
export function reactComponentName(el: Element): string | null {
  try {
    const key = fiberKey(el)
    if (!key) return null
    const fiber = (el as unknown as Record<string, unknown>)[key] as FiberLike | undefined
    return fiberTypeName(fiber, 0)
  } catch {
    return null
  }
}
