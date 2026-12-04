import { fingerprint } from '@overbug/core'
import {
  pageInfo,
  domSnapshot,
  screenshotNode,
  screenshotPage,
} from '@overbug/capture'
import type { ConsoleEntry, NetworkEntry } from '@overbug/capture'
import type { ReportPayload } from './types'
import type { ResolvedConfig } from './config'

export interface CollectedRuntime {
  console: ConsoleEntry[]
  errors: ConsoleEntry[]
  network: NetworkEntry[]
}

export interface BuildInput {
  cfg: ResolvedConfig
  /** The element the user selected, or null to capture the whole page (simple mode). */
  el: Element | null
  runtime: CollectedRuntime
  stopConsole?: () => void
  stopNetwork?: () => void
}

/** Assemble a complete report. Screenshot may be null (tainted canvas); the rest
 *  is always populated. Never throws. */
export async function assembleReport(input: BuildInput): Promise<ReportPayload> {
  const { cfg, el, runtime } = input
  const page = pageInfo()
  const fp = el ? fingerprint(el) : null

  let screenshot: string | null = null
  let screenshotNote: string | null = null
  if (cfg.enableScreenshot) {
    screenshot = el ? await screenshotNode(el) : await screenshotPage()
    if (screenshot === null) {
      screenshotNote =
        'screenshot unavailable: tainted canvas (cross-origin images/fonts or canvas content) or render failure'
    }
  } else {
    screenshotNote = 'screenshot disabled'
  }

  const payload: ReportPayload = {
    version: '0.1.0',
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
    annotations: [],
  }

  input.stopConsole?.()
  input.stopNetwork?.()
  return payload
}

/** Submit the payload: POST to endpoint, else hand to the in-page handler. */
export async function submitReport(payload: ReportPayload, cfg: ResolvedConfig): Promise<void> {
  if (cfg.onReport) {
    cfg.onReport(payload)
    return
  }
  if (!cfg.endpoint) return
  await fetch(cfg.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}
