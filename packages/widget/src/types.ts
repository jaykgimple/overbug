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

export type PillPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

/** Named color themes. Each resolves to the four tokens in `OverbugPalette`. */
export type PaletteName = 'rose' | 'ocean' | 'forest' | 'amber' | 'violet'

/** A resolved color theme: the accent plus its hover shade, a soft tint, and the
 *  text/icon color that sits on the accent. Accent vs contrast holds WCAG AA. */
export interface OverbugPalette {
  name: PaletteName
  accent: string
  accentHover: string
  accentSoft: string
  accentContrast: string
}

/** Feedback classification. Mirrors the shared taxonomy across Overbug's apps. */
export type FeedbackType = 'general' | 'bug' | 'feature' | 'idea' | 'ux' | 'content' | 'other'
export type Severity = 'low' | 'medium' | 'high' | 'critical'

/** A file attached to a report (base64 data URL, capped per-file). */
export interface Attachment {
  name: string
  mime: string
  size: number
  dataUrl: string
}

export interface WidgetConfig {
  /** Identity stamped into every report (host-passthrough). */
  identity?: Identity
  /** POST target for reports. One of endpoint or onReport is required. */
  endpoint?: string
  /** Alternative to endpoint: handle the payload in-page. */
  onReport?: (payload: ReportPayload) => void
  position?: PillPosition
  label?: string
  /** Which capture modules to include. Screenshot can be null on tainted canvas. */
  enableScreenshot?: boolean
  enableNetwork?: boolean
  enableConsole?: boolean
  enableSnapshot?: boolean
  /** Allow annotation before submit. */
  annotate?: boolean
  /** Named palette: 'rose' | 'ocean' | 'forest' | 'amber' | 'violet'. Default 'rose'. */
  palette?: PaletteName
  /** @deprecated Raw accent override. If set it wins over `palette` (hover/soft are derived, contrast stays white). */
  color?: string
  /** Show the full form (type/severity/title/labels/attachments/email). Default true. */
  form?: boolean
  /** Show the "My feedback" thread view (requires endpoint + identity.userId). Default true. */
  threads?: boolean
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
  /** Form fields (present when `form` is enabled). */
  type: FeedbackType
  severity: Severity
  title: string | null
  message: string
  labels: string[]
  email: string | null
  attachments: Attachment[]
  /** Client-generated id for idempotent retries. */
  clientId: string
}

/** Triage lifecycle (shared with the apps). */
export type ReportStatus = 'open' | 'reviewed' | 'resolved'

export interface Reply {
  id: string
  body: string
  authorName: string
  createdAt: string
}

/** A reporter-facing thread (their report + admin replies + status). */
export interface Thread {
  id: string
  message: string
  type: string
  status: ReportStatus
  comment: string | null
  createdAt: string
  replies: Reply[]
}