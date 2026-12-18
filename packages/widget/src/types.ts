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

/** All user-facing copy, overridable via `WidgetConfig.strings`. */
export interface UiStrings {
  reportBug: string
  sendFeedback: string
  myFeedback: string
  newFeedback: string
  whatWentWrong: string
  describePlaceholder: string
  screenshot: string
  fullPage: string
  pickElement: string
  attach: string
  addDetails: string
  hideDetails: string
  type: string
  severity: string
  title: string
  labels: string
  email: string
  addLabelPlaceholder: string
  send: string
  sending: string
  feedbackReceived: string
  followUpdates: string
  viewReport: string
  sendAnother: string
  noFeedback: string
  reply: string
  replyPlaceholder: string
  capture: string
  crop: string
  annotate: string
  done: string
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
  /** Shared secret sent as `x-overbug-token` on submit + thread requests, when the
   *  server enforces one. Empty = no auth header. */
  token?: string
  /** CSS selectors to strip from the DOM snapshot and (best effort) blur in the
   *  screenshot. Useful for gating sensitive content off from reports. */
  redact?: string[]
  /** Capture the full page instead of just the viewport. Default false. */
  fullPage?: boolean
  /** Partial override of the user-facing strings (shallow-merged over English). */
  strings?: Partial<UiStrings>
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
  /** Recent interactions (click/keydown/nav) leading up to the report. */
  breadcrumbs: BreadcrumbEntry[]
  /** Errors that fired before the widget attached (drained from window.__overbugPre). */
  preInitErrors: PreInitError[]
}

export interface BreadcrumbEntry {
  type: string
  label: string
  time: number
}

export interface PreInitError {
  message: string
  source?: string
  line?: number
  col?: number
  time: number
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