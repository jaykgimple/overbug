import type { WidgetConfig, OverbugPalette, PaletteName, UiStrings } from './types'
import { DEFAULT_STRINGS } from './strings'

export interface ResolvedTheme {
  name: PaletteName | 'custom'
  accent: string
  accentHover: string
  accentSoft: string
  accentContrast: string
}

export interface ResolvedConfig {
  identity: NonNullable<WidgetConfig['identity']>
  position: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
  label: string
  theme: ResolvedTheme
  enableScreenshot: boolean
  enableNetwork: boolean
  enableConsole: boolean
  enableSnapshot: boolean
  annotate: boolean
  form: boolean
  threads: boolean
  token?: string
  redact: string[]
  fullPage: boolean
  strings: UiStrings
  endpoint?: string
  onReport?: WidgetConfig['onReport']
}

/** The five named palettes. Rose is the default (continuity with the original
 *  accent). accent vs accentContrast clears WCAG AA (>= 4.5:1); amber is the
 *  deliberate light case, so its contrast text is a near-black. */
export const PALETTES: Record<PaletteName, OverbugPalette> = {
  rose:   { name: 'rose',   accent: '#e11d48', accentHover: '#be123c', accentSoft: '#ffe4e6', accentContrast: '#ffffff' },
  ocean:  { name: 'ocean',  accent: '#0369a1', accentHover: '#075985', accentSoft: '#e0f2fe', accentContrast: '#ffffff' },
  forest: { name: 'forest', accent: '#15803d', accentHover: '#166534', accentSoft: '#dcfce7', accentContrast: '#ffffff' },
  amber:  { name: 'amber',  accent: '#f59e0b', accentHover: '#d97706', accentSoft: '#fef3c7', accentContrast: '#1c1917' },
  violet: { name: 'violet', accent: '#6d28d9', accentHover: '#5b21b6', accentSoft: '#ede9fe', accentContrast: '#ffffff' },
}

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))$/

/** Only accept real CSS color literals; anything else (a string containing
 *  `;` or `}`) would break out of the interpolated CSS. */
function sanitizeColor(input: string, fallback: string): string {
  const v = input.trim()
  return COLOR_RE.test(v) ? v : fallback
}

/** Resolve the four-token theme: a named palette, or a raw `color` override.
 *  A custom color derives its hover (darken) + soft (tint) via CSS color-mix so
 *  any valid CSS color works without JS color math. */
function resolveTheme(raw: WidgetConfig): ResolvedTheme {
  if (raw.color != null) {
    const accent = sanitizeColor(raw.color, PALETTES.rose.accent)
    return {
      name: 'custom',
      accent,
      accentHover: `color-mix(in srgb, ${accent} 85%, black)`,
      accentSoft: `color-mix(in srgb, ${accent} 12%, white)`,
      accentContrast: '#ffffff',
    }
  }
  const name: PaletteName = raw.palette && PALETTES[raw.palette] ? raw.palette : 'rose'
  return { ...PALETTES[name] }
}

/** Merge user config over defaults and validate the one required transport. */
export function resolveConfig(raw: WidgetConfig): ResolvedConfig {
  const cfg: ResolvedConfig = {
    identity: raw.identity ?? {},
    position: raw.position ?? 'bottom-right',
    label: raw.label?.trim() || 'Report bug',
    theme: resolveTheme(raw),
    enableScreenshot: raw.enableScreenshot ?? true,
    enableNetwork: raw.enableNetwork ?? true,
    enableConsole: raw.enableConsole ?? true,
    enableSnapshot: raw.enableSnapshot ?? true,
    annotate: raw.annotate ?? true,
    form: raw.form ?? true,
    threads: raw.threads ?? true,
    token: raw.token,
    redact: raw.redact ?? [],
    fullPage: raw.fullPage ?? false,
    strings: { ...DEFAULT_STRINGS, ...raw.strings },
    endpoint: raw.endpoint,
    onReport: raw.onReport,
  }
  if (!cfg.endpoint && !cfg.onReport) {
    throw new Error('[overbug] provide `endpoint` (POST URL) or `onReport` (in-page handler)')
  }
  return cfg
}
