/** Ring-buffer console + browser-error capture. Patches console.* and restores on stop. */

export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'debug'

export interface ConsoleEntry {
  level: ConsoleLevel
  args: unknown[]
  time: string
}

export interface ConsoleCapture {
  entries: ConsoleEntry[]
  errors: ConsoleEntry[]
  stop: () => void
}

const LEVELS: ConsoleLevel[] = ['log', 'info', 'warn', 'error', 'debug']

export function captureConsole(opts: { limit?: number } = {}): ConsoleCapture {
  const limit = opts.limit ?? 100
  const entries: ConsoleEntry[] = []
  const errors: ConsoleEntry[] = []
  const c = console as unknown as Record<ConsoleLevel, (...a: unknown[]) => void>
  const original: Partial<Record<ConsoleLevel, (...a: unknown[]) => void>> = {}

  const push = (level: ConsoleLevel, args: unknown[]) => {
    const entry: ConsoleEntry = { level, args, time: new Date().toISOString() }
    entries.push(entry)
    if (entries.length > limit) entries.shift()
    if (level === 'error' || level === 'warn') {
      errors.push(entry)
      if (errors.length > limit) errors.shift()
    }
  }

  for (const level of LEVELS) {
    original[level] = c[level]
    c[level] = (...args: unknown[]) => {
      push(level, args)
      original[level]?.(...args)
    }
  }

  const onError = (e: ErrorEvent) => push('error', [e.message, e.filename, e.lineno, e.colno])
  const onReject = (e: PromiseRejectionEvent) => push('error', [e.reason])
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onReject)

  const stop = () => {
    for (const level of LEVELS) {
      if (original[level]) c[level] = original[level]!
    }
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onReject)
  }

  return { entries, errors, stop }
}
