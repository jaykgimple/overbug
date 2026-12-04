import type { WidgetConfig, ReportPayload } from './types'
import { resolveConfig, type ResolvedConfig } from './config'
import { assembleReport, submitReport, type CollectedRuntime } from './report'
import { captureConsole, captureNetwork } from '@overbug/capture'

export interface OverbugInstance {
  destroy: () => void
  /** Manually open the select flow (qc mode). */
  captureNow: () => void
  /** Expose config for debugging. */
  config: ResolvedConfig
}

const Z_INDEX = '2147483000'

const PILL_CSS = `
  :host { all: initial; }
  button {
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 14px; font-weight: 600;
    color: #fff; background: VAR;
    border: none; border-radius: 999px;
    padding: 10px 16px; cursor: pointer;
    box-shadow: 0 4px 14px rgba(0,0,0,.28);
    transition: transform .1s ease;
  }
  button:hover { transform: translateY(-1px); }
  button:active { transform: translateY(0); }
`

export function init(config: WidgetConfig): OverbugInstance {
  const cfg = resolveConfig(config)

  // Start session-wide collectors so a report includes history, not just the moment.
  const consoleCap = cfg.enableConsole ? captureConsole() : null
  const networkCap = cfg.enableNetwork ? captureNetwork() : null

  const runtime: CollectedRuntime = { console: [], errors: [], network: [] }
  const refreshRuntime = () => {
    runtime.console = consoleCap ? consoleCap.entries.slice() : []
    runtime.errors = consoleCap ? consoleCap.errors.slice() : []
    runtime.network = networkCap ? networkCap.entries.slice() : []
  }

  const host = document.createElement('div')
  host.style.cssText = `position:fixed;${positionToCss(cfg.position)}z-index:${Z_INDEX};`
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = PILL_CSS.replace('VAR', cfg.color)
  const btn = document.createElement('button')
  btn.textContent = cfg.label
  shadow.append(style, btn)

  const highlight = document.createElement('div')
  highlight.style.cssText =
    `position:fixed;pointer-events:none;box-shadow:0 0 0 2px ${cfg.color};` +
    `background:${cfg.color}14;transition:all .08s ease;display:none;z-index:${Z_INDEX};`
  document.body.appendChild(highlight)

  let armed = false

  const setHighlight = (el: Element | null) => {
    if (!el) {
      highlight.style.display = 'none'
      return
    }
    const r = el.getBoundingClientRect()
    highlight.style.display = 'block'
    highlight.style.left = `${r.left}px`
    highlight.style.top = `${r.top}px`
    highlight.style.width = `${r.width}px`
    highlight.style.height = `${r.height}px`
  }

  const finish = (el: Element | null) => {
    if (armed) {
      armed = false
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('click', onClick, true)
    }
    setHighlight(null)
    refreshRuntime()
    void submit(el)
  }

  async function submit(el: Element | null): Promise<void> {
    let payload: ReportPayload
    try {
      payload = await assembleReport({
        cfg,
        el,
        runtime,
        stopConsole: consoleCap?.stop,
        stopNetwork: networkCap?.stop,
      })
    } catch {
      return
    }
    try {
      await submitReport(payload, cfg)
      toast('Thanks  -  report sent')
    } catch {
      toast('Could not send report')
    }
  }

  const onMove = (e: MouseEvent) => setHighlight(e.target instanceof Element ? e.target : null)

  const onClick = (e: MouseEvent) => {
    if (!armed) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.target instanceof Element ? e.target : null
    finish(el)
  }

  const arm = () => {
    if (cfg.mode === 'simple') {
      finish(null)
      return
    }
    armed = true
    document.addEventListener('mousemove', onMove)
    document.addEventListener('click', onClick, true)
    toast('Click the element you want to report')
  }

  if (cfg.mode === 'simple') {
    btn.addEventListener('click', () => finish(null))
  } else {
    btn.addEventListener('click', arm)
  }

  // toast + positioning helpers
  const toast = (msg: string) => {
    const t = document.createElement('div')
    t.textContent = msg
    t.style.cssText =
      'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:' + Z_INDEX +
      ';background:#111;color:#fff;padding:10px 18px;border-radius:8px;font-family:system-ui;' +
      'font-size:14px;opacity:.95;'
    document.body.appendChild(t)
    setTimeout(() => t.remove(), 2600)
  }

  document.body.appendChild(host)

  return {
    config: cfg,
    captureNow: arm,
    destroy: () => {
      host.remove()
      highlight.remove()
      consoleCap?.stop()
      networkCap?.stop()
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('click', onClick, true)
    },
  }
}

function positionToCss(pos: ResolvedConfig['position']): string {
  switch (pos) {
    case 'bottom-left':
      return 'bottom:20px;left:20px;'
    case 'top-right':
      return 'top:20px;right:20px;'
    case 'top-left':
      return 'top:20px;left:20px;'
    case 'bottom-right':
    default:
      return 'bottom:20px;right:20px;'
  }
}
