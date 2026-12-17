import type { WidgetConfig } from './types'

export interface ResolvedConfig {
  identity: NonNullable<WidgetConfig['identity']>
  mode: 'simple' | 'qc'
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
  label: string
  color: string
  enableScreenshot: boolean
  enableNetwork: boolean
  enableConsole: boolean
  enableSnapshot: boolean
  annotate: boolean
  form: boolean
  threads: boolean
  endpoint?: string
  onReport?: WidgetConfig['onReport']
}

const DEFAULTS: ResolvedConfig = {
  identity: {},
  mode: 'qc',
  position: 'bottom-right',
  label: 'Report bug',
  color: '#e11d48',
  enableScreenshot: true,
  enableNetwork: true,
  enableConsole: true,
  enableSnapshot: true,
  annotate: true,
  form: true,
  threads: true,
}

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\\([^)]*\\)|hsla?\\([^)]*\\))$/

/** Only accept real CSS color literals; anything else (e.g. a string containing
 *  `;` or `}`) would break out of the interpolated CSS declaration. */
function sanitizeColor(input: string, fallback: string): string {
  const v = input.trim()
  return COLOR_RE.test(v) ? v : fallback
}

/** Merge user config over defaults and validate the one required transport. */
export function resolveConfig(raw: WidgetConfig): ResolvedConfig {
  const cfg: ResolvedConfig = { ...DEFAULTS, ...raw, identity: raw.identity ?? {} }
  if (!cfg.endpoint && !cfg.onReport) {
    throw new Error('[overbug] provide `endpoint` (POST URL) or `onReport` (in-page handler)')
  }
  if (!cfg.label || !cfg.label.trim()) cfg.label = DEFAULTS.label
  cfg.color = sanitizeColor(cfg.color, DEFAULTS.color)
  return cfg
}