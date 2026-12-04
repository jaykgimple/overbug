/** Page + viewport context. Pure metadata: no secrets, no DOM dump. */

export interface Viewport {
  width: number
  height: number
  dpr: number
}

export interface PageInfo {
  url: string
  referrer: string
  userAgent: string
  viewport: Viewport
  lang: string
  timezone: string
  timestamp: string
}

function viewport(): Viewport {
  const w = window
  const de = document.documentElement
  return {
    width: w.innerWidth || de.clientWidth || 0,
    height: w.innerHeight || de.clientHeight || 0,
    dpr: w.devicePixelRatio || 1,
  }
}

export function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

const SENSITIVE_KEY = /token|auth|session|secret|api_?key|pass(word)?|signature|nonce/i

/** Redact sensitive query/hash values from a URL so session tokens never leak
 *  into a bug report. Best-effort; returns the original on parse failure. */
export function redactUrl(raw: string): string {
  try {
    const u = new URL(raw)
    let changed = false
    for (const key of Array.from(u.searchParams.keys())) {
      if (SENSITIVE_KEY.test(key)) {
        u.searchParams.set(key, '[REDACTED]')
        changed = true
      }
    }
    if (u.hash && SENSITIVE_KEY.test(u.hash)) {
      u.hash = ''
      changed = true
    }
    return changed ? u.toString() : raw
  } catch {
    return raw
  }
}

export function pageInfo(): PageInfo {
  return {
    url: redactUrl(window.location.href),
    referrer: document.referrer ? redactUrl(document.referrer) : '',
    userAgent: navigator.userAgent,
    viewport: viewport(),
    lang: document.documentElement.lang || navigator.language,
    timezone: timezone(),
    timestamp: new Date().toISOString(),
  }
}
