import { fingerprint } from '@overbug/core'
import {
  pageInfo,
  domSnapshot,
  screenshotNode,
  screenshotPage,
} from '@overbug/capture'
import type { ConsoleEntry, NetworkEntry } from '@overbug/capture'
import type { Stroke } from '@overbug/annotate'
import type { ReportPayload, FeedbackType, Severity, Attachment, BreadcrumbEntry, PreInitError } from './types'
import type { ResolvedConfig } from './config'
import { VERSION } from './version'

export interface CollectedRuntime {
  console: ConsoleEntry[]
  errors: ConsoleEntry[]
  network: NetworkEntry[]
  breadcrumbs: BreadcrumbEntry[]
  preInitErrors: PreInitError[]
}

/** The reporter's form state, collected by the widget form. */
export interface FormState {
  type: FeedbackType
  severity: Severity
  title: string | null
  message: string
  labels: string[]
  email: string | null
  attachments: Attachment[]
  screenshot: string | null
  annotations: Stroke[]
  clientId: string
}

export interface BuildInput {
  cfg: ResolvedConfig
  /** The element the user selected, or null to capture the whole page. */
  el: Element | null
  runtime: CollectedRuntime
  form: FormState
  stopConsole?: () => void
  stopNetwork?: () => void
}

/** Assemble a complete report. Screenshot may be null (tainted canvas); the rest
 *  is always populated. Never throws. */
export async function assembleReport(input: BuildInput): Promise<ReportPayload> {
  const { cfg, el, runtime, form } = input
  const page = pageInfo()
  const fp = el ? fingerprint(el) : null

  let screenshot = form.screenshot
  let screenshotNote: string | null = null
  if (cfg.enableScreenshot && !screenshot) {
    screenshot = el ? await screenshotNode(el) : await screenshotPage()
    if (screenshot === null) {
      screenshotNote =
        'screenshot unavailable: tainted canvas (cross-origin images/fonts or canvas content) or render failure'
    }
  } else if (!cfg.enableScreenshot) {
    screenshotNote = 'screenshot disabled'
  }

  const payload: ReportPayload = {
    version: VERSION,
    meta: cfg.identity,
    page,
    fingerprint: fp,
    screenshot: cfg.enableScreenshot ? screenshot : null,
    screenshotNote,
    network: cfg.enableNetwork ? runtime.network : [],
    console: cfg.enableConsole ? runtime.console : [],
    errors: cfg.enableConsole ? runtime.errors : [],
    snapshot: cfg.enableSnapshot
      ? domSnapshot(document.body, { stripScripts: true, stripEventHandlers: true })
      : null,
    annotations: form.annotations,
    type: form.type,
    severity: form.severity,
    title: form.title,
    message: form.message,
    labels: form.labels,
    email: form.email,
    attachments: form.attachments,
    clientId: form.clientId,
    breadcrumbs: runtime.breadcrumbs,
    preInitErrors: runtime.preInitErrors,
  }

  input.stopConsole?.()
  input.stopNetwork?.()
  return payload
}

/** Submit the payload: POST to `${endpoint}/api/reports`, else hand to the in-page handler. */
export async function submitReport(payload: ReportPayload, cfg: ResolvedConfig): Promise<void> {
  if (cfg.onReport) {
    cfg.onReport(payload)
    return
  }
  if (!cfg.endpoint) return
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cfg.token) headers['x-overbug-token'] = cfg.token
  const res = await fetch(`${cfg.endpoint}/api/reports`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error(`report rejected: ${res.status}`)
}

/** A short, collision-resistant client id for idempotent retries. */
export function generateClientId(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}