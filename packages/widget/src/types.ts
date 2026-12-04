import type { ElementFingerprint } from '@overbug/core'
import type { ConsoleEntry } from '@overbug/capture'
import type { NetworkEntry } from '@overbug/capture'
import type { Stroke } from '@overbug/annotate'
import type { PageInfo } from '@overbug/capture'

/** Host-passthrough identity. Overbug keeps no user store; the host supplies
 *  whatever it wants in the report (reporting user, email, role, QC flag). */
export interface Identity {
  userId?: string
  email?: string
  role?: string
  qc?: boolean
}

export type WidgetMode = 'simple' | 'qc'
export type PillPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

export interface WidgetConfig {
  /** Identity stamped into every report (host-passthrough). */
  identity?: Identity
  /** POST target for reports. One of endpoint or onReport is required. */
  endpoint?: string
  /** Alternative to endpoint: handle the payload in-page. */
  onReport?: (payload: ReportPayload) => void
  /** 'qc' = select an element, annotate, submit. 'simple' = capture page, submit now. */
  mode?: WidgetMode
  position?: PillPosition
  label?: string
  /** Which capture modules to include. Screenshot can be null on tainted canvas. */
  enableScreenshot?: boolean
  enableNetwork?: boolean
  enableConsole?: boolean
  enableSnapshot?: boolean
  /** Allow annotation before submit (qc mode). */
  annotate?: boolean
  /** Accent color for the pill + highlight. */
  color?: string
}

export interface CaptureSet {
  page: PageInfo
  fingerprint: ElementFingerprint | null
  screenshot: string | null
  /** Why `screenshot` is null (tainted canvas, render failure, or disabled); null when a screenshot is present. */
  screenshotNote: string | null
  network: NetworkEntry[]
  console: ConsoleEntry[]
  errors: ConsoleEntry[]
  snapshot: string | null
  annotations: Stroke[]
}

/** UNTRUSTED: every field is captured DOM/navigation data. The receiver MUST
 *  treat snapshot, console args, network URLs and page.* as plain text and
 *  never render them as HTML. page.url / referrer are token-redacted at capture. */
export interface ReportPayload extends CaptureSet {
  version: string
  meta: Identity
}
