/** Resource-timing capture via PerformanceObserver, with a synchronous backfill. */

export interface NetworkEntry {
  name: string
  initiatorType: string
  duration: number
  startTime: number
}

export interface NetworkCapture {
  entries: NetworkEntry[]
  stop: () => void
}

const toEntry = (r: PerformanceResourceTiming): NetworkEntry => ({
  name: r.name,
  initiatorType: r.initiatorType,
  duration: r.duration,
  startTime: r.startTime,
})

export function captureNetwork(opts: { limit?: number } = {}): NetworkCapture {
  const limit = opts.limit ?? 100
  const entries: NetworkEntry[] = []
  let observer: PerformanceObserver | null = null

  const push = (e: NetworkEntry) => {
    entries.push(e)
    if (entries.length > limit) entries.shift()
  }

  // Backfill resources loaded before capture started.
  try {
    for (const r of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
      push(toEntry(r))
    }
  } catch {
    /* no resource timing support */
  }

  if (typeof PerformanceObserver !== 'undefined') {
    try {
      observer = new PerformanceObserver((list) => {
        for (const r of list.getEntries() as PerformanceResourceTiming[]) push(toEntry(r))
      })
      observer.observe({ entryTypes: ['resource'] })
    } catch {
      observer = null
    }
  }

  const stop = () => {
    observer?.disconnect()
    observer = null
  }

  return { entries, stop }
}
