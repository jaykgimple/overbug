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
}

/** Merge user config over defaults and validate the one required transport. */
export function resolveConfig(raw: WidgetConfig): ResolvedConfig {
  const cfg: ResolvedConfig = { ...DEFAULTS, ...raw, identity: raw.identity ?? {} }
  if (!cfg.endpoint && !cfg.onReport) {
    throw new Error('[overbug] provide `endpoint` (POST URL) or `onReport` (in-page handler)')
  }
  if (!cfg.label || !cfg.label.trim()) cfg.label = DEFAULTS.label
  return cfg
}
