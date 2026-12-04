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

export function pageInfo(): PageInfo {
  return {
    url: window.location.href,
    referrer: document.referrer,
    userAgent: navigator.userAgent,
    viewport: viewport(),
    lang: document.documentElement.lang || navigator.language,
    timezone: timezone(),
    timestamp: new Date().toISOString(),
  }
}
