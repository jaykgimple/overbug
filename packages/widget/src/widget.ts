import { resolveConfig, type ResolvedConfig } from './config'
import { assembleReport, submitReport, generateClientId, type CollectedRuntime, type FormState } from './report'
import type { WidgetConfig, Attachment, Thread, FeedbackType, Severity, BreadcrumbEntry, PreInitError } from './types'
import { captureConsole, captureNetwork, screenshotViewport, screenshotPage } from '@overbug/capture'
import { createAnnotator } from '@overbug/annotate'
import type { Tool, Stroke } from '@overbug/annotate'
import { fingerprint, elementLabel } from '@overbug/core'
import { CSS, OVERLAY_CSS } from './styles'
import * as I from './icons'

const TYPES: FeedbackType[] = ['general', 'bug', 'feature', 'idea', 'ux', 'content', 'other']
const SEVERITIES: Severity[] = ['low', 'medium', 'high', 'critical']
const ANNOT_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8']
const ANNOT_SIZES = [2, 4, 8]
const TOOLS: [Tool, string][] = [['pen', 'Pen'], ['arrow', 'Arrow'], ['box', 'Box'], ['text', 'Text']]
const DRAFT_KEY = 'overbug-draft'

export interface OverbugInstance {
  destroy: () => void
  captureNow: () => void
  config: ResolvedConfig
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: (Node | string | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v as string
    else if (k === 'html') el.innerHTML = v as string
    else if (k === 'value') (el as unknown as HTMLInputElement).value = v as string
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener)
    else if (v !== null && v !== undefined) el.setAttribute(k, String(v))
  }
  for (const c of children) if (c !== null && c !== undefined) el.append(c)
  return el
}

const elLabel = (el: Element | null): string => (el ? elementLabel(fingerprint(el)) : '')

export function init(config: WidgetConfig): OverbugInstance {
  const cfg = resolveConfig(config)
  const S = cfg.strings
  const consoleCap = cfg.enableConsole ? captureConsole() : null
  const networkCap = cfg.enableNetwork ? captureNetwork() : null
  // Breadcrumb ring of recent interactions, plus a drain of pre-init errors the
  // host may have captured before the bundle loaded (via window.__overbugPre).
  const breadcrumbs: BreadcrumbEntry[] = []
  const pushBreadcrumb = (type: string, label: string): void => {
    breadcrumbs.push({ type, label, time: Date.now() })
    if (breadcrumbs.length > 20) breadcrumbs.shift()
  }
  const preInitErrors: PreInitError[] = []
  {
    const pre = (globalThis as unknown as { __overbugPre?: unknown }).__overbugPre
    if (Array.isArray(pre)) {
      for (const e of pre) if (e && typeof (e as PreInitError).message === 'string') preInitErrors.push(e as PreInitError)
      ;(globalThis as unknown as { __overbugPre?: unknown }).__overbugPre = []
    }
  }
  const runtime: CollectedRuntime = { console: [], errors: [], network: [], breadcrumbs, preInitErrors }
  const refreshRuntime = () => {
    runtime.console = consoleCap ? consoleCap.entries.slice() : []
    runtime.errors = consoleCap ? consoleCap.errors.slice() : []
    runtime.network = networkCap ? networkCap.entries.slice() : []
  }

  // --- state ---
  let open = false
  let view: 'form' | 'done' | 'mine' = 'form'
  let type: FeedbackType = 'bug'
  let severity: Severity = 'medium'
  let title = ''
  let message = ''
  let email = cfg.identity.email ?? ''
  let labels: string[] = []
  let attachments: Attachment[] = []
  let screenshot: string | null = null
  let annotations: Stroke[] = []
  let element: Element | null = null
  let unread = 0
  let threads: Thread[] = []
  let busy = false
  let inspecting = false
  let pendingElement: Element | null = null
  let clientId = generateClientId()
  let showDetails = false
  let labelInput = ''

  // --- shadow DOM + global overlay styles ---
  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'open' })
  const theme = cfg.theme
  host.style.setProperty('--ob-accent', theme.accent)
  host.style.setProperty('--ob-accent-hover', theme.accentHover)
  host.style.setProperty('--ob-accent-soft', theme.accentSoft)
  host.style.setProperty('--ob-accent-contrast', theme.accentContrast)
  const style = document.createElement('style')
  style.textContent = CSS
  shadow.append(style)

  // Overlay styles must live in the page (the overlays escape the shadow).
  const overlayStyle = document.createElement('style')
  overlayStyle.dataset.overbug = 'overlay'
  overlayStyle.textContent = OVERLAY_CSS
  document.head.append(overlayStyle)

  const posCls = `pos-${cfg.position}`
  const pill = h('button', { class: `ob-pill ${posCls}`, 'aria-label': S.reportBug, title: S.reportBug, html: I.bug })
  const badge = h('span', { class: 'ob-badge', style: 'display:none' })
  pill.append(badge)
  shadow.append(pill)

  const panel = h('div', { class: `ob-panel ${posCls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': S.sendFeedback })
  panel.style.display = 'none'
  shadow.append(panel)
  document.body.append(host)

  // --- overlays (appended to the page so they escape the shadow) ---
  const inspectPill = h('div', { class: 'ob-inspect', style: 'display:none' }, 'Tap or click an element to select it · Esc to cancel')
  const confirmBox = h('div', { class: 'ob-confirm', style: 'display:none' })
  const annotateOverlay = h('div', { class: 'ob-annotate', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Annotate', style: 'display:none' })
  const highlight = document.createElement('div')
  highlight.style.cssText = `position:fixed;pointer-events:none;box-shadow:0 0 0 2px ${theme.accent};background:${theme.accent}14;transition:all .08s ease;display:none;z-index:2147483002;`
  document.body.append(inspectPill, confirmBox, annotateOverlay, highlight)

  const toast = (msg: string) => {
    const t = h('div', { class: 'ob-inspect', role: 'status' }, msg)
    document.body.append(t)
    setTimeout(() => t.remove(), 2600)
  }

  const api = (path: string) => `${cfg.endpoint ?? ''}${path}`
  const authHeaders = (): Record<string, string> => (cfg.token ? { 'x-overbug-token': cfg.token } : {})

  // --- threads ---
  const loadMine = async () => {
    if (!cfg.endpoint || !cfg.identity.userId || !cfg.threads) return
    try {
      const res = await fetch(api(`/api/mine?userId=${encodeURIComponent(cfg.identity.userId)}`), { headers: authHeaders() })
      if (!res.ok) return
      const data = (await res.json()) as { threads: Thread[]; unread: number }
      threads = data.threads ?? []
      unread = data.unread ?? 0
      badge.style.display = unread > 0 ? 'flex' : 'none'
      badge.textContent = unread > 99 ? '99+' : String(unread)
      pill.setAttribute('aria-label', unread > 0 ? `${S.reportBug}, ${unread} unread replies` : S.reportBug)
      if (view === 'mine') render()
    } catch { /* ignore */ }
  }

  const markRead = async () => {
    if (!cfg.endpoint || !cfg.identity.userId) return
    try {
      await fetch(api(`/api/mine/read?userId=${encodeURIComponent(cfg.identity.userId)}`), { method: 'POST', headers: authHeaders() })
    } catch { /* ignore */ }
    unread = 0
    badge.style.display = 'none'
  }

  const postReply = async (id: string, body: string, done: () => void) => {
    if (!cfg.endpoint) return
    try {
      const res = await fetch(api(`/api/reports/${id}/replies`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ body, userId: cfg.identity.userId }),
      })
      if (!res.ok) { toast("Couldn't send reply"); return }
      done()
      loadMine()
    } catch { toast("Couldn't send reply") }
  }

  // --- draft recovery ---
  const saveDraft = () => {
    try {
      const d = { type, severity, title, message, labels, email }
      if (message.trim() || title.trim() || labels.length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
      else localStorage.removeItem(DRAFT_KEY)
    } catch { /* ignore */ }
  }
  const restoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return
      const d = JSON.parse(raw)
      if (d.message) message = d.message
      if (d.title) title = d.title
      if (d.type) type = d.type
      if (d.severity) severity = d.severity
      if (Array.isArray(d.labels)) labels = d.labels
      if (d.email) email = d.email
    } catch { /* ignore */ }
  }
  restoreDraft()

  // --- capture (viewport or full page) ---
  const capture = async () => {
    if (busy) return
    busy = true
    render()
    try {
      const dataUrl = cfg.fullPage ? await screenshotPage({ redact: cfg.redact }) : await screenshotViewport({ redact: cfg.redact })
      if (dataUrl) {
        screenshot = dataUrl
        annotations = []
        renderEditor()
      } else {
        toast('Screen capture unavailable')
      }
    } catch {
      toast('Screen capture failed')
    } finally {
      busy = false
      render()
    }
  }

  // --- element picker (touch-first) ---
  const setHighlight = (el: Element | null) => {
    if (!el) { highlight.style.display = 'none'; return }
    const r = el.getBoundingClientRect()
    highlight.style.display = 'block'
    highlight.style.left = `${r.left}px`
    highlight.style.top = `${r.top}px`
    highlight.style.width = `${r.width}px`
    highlight.style.height = `${r.height}px`
  }
  const stopInspect = () => {
    inspecting = false
    inspectPill.style.display = 'none'
    setHighlight(null)
    document.removeEventListener('pointermove', onHover, true)
    document.removeEventListener('pointerdown', onPick, true)
    document.removeEventListener('contextmenu', onPick, true)
    document.removeEventListener('keydown', onCancel, true)
  }
  const onHover = (e: PointerEvent) => {
    const raw = e.target as Element
    if (!raw || raw.nodeType !== 1) return
    if (raw.closest('.ob-pill, .ob-panel, .ob-inspect, .ob-confirm, .ob-annotate, [data-overbug-ignore]')) { setHighlight(null); return }
    if (raw === document.body || raw === document.documentElement) { setHighlight(null); return }
    setHighlight(raw)
  }
  const onPick = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
    const raw = e.target as Element
    if (!raw || raw.nodeType !== 1) return
    if (raw.closest('.ob-pill, .ob-panel, .ob-inspect, .ob-confirm, .ob-annotate, [data-overbug-ignore]')) return
    stopInspect()
    pendingElement = raw
    renderConfirm()
  }
  const onCancel = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      stopInspect()
      open = true
      panel.style.display = 'flex'
      render()
    }
  }
  const startInspect = () => {
    open = false
    panel.style.display = 'none'
    inspecting = true
    inspectPill.style.display = 'block'
    document.addEventListener('pointermove', onHover, true)
    document.addEventListener('pointerdown', onPick, true)
    document.addEventListener('contextmenu', onPick, true)
    document.addEventListener('keydown', onCancel, true)
  }

  // --- attachments ---
  const fileInput = h('input', { type: 'file', multiple: 'true', accept: 'image/*,.pdf,.txt,.doc,.docx,.md', style: 'display:none' })
  document.body.append(fileInput)
  fileInput.addEventListener('change', () => {
    const files = fileInput.files
    if (!files) return
    for (const file of Array.from(files).slice(0, Math.max(0, 3 - attachments.length))) {
      if (file.size > 2_600_000) continue
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : ''
        if (!dataUrl || !dataUrl.startsWith('data:')) return
        attachments = [...attachments, { name: file.name, mime: file.type || 'application/octet-stream', size: file.size, dataUrl }]
        render()
      }
      reader.readAsDataURL(file)
    }
    fileInput.value = ''
  })

  // --- submit ---
  const submit = async () => {
    if (!message.trim() || busy) return
    busy = true
    render()
    try {
      refreshRuntime()
      const form: FormState = {
        type, severity, title: title.trim() || null, message: message.trim(),
        labels, email: email.trim() || null, attachments, screenshot, annotations, clientId,
      }
      const payload = await assembleReport({ cfg, el: element, runtime, form, stopConsole: consoleCap?.stop, stopNetwork: networkCap?.stop })
      await submitReport(payload, cfg)
      try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ }
      title = ''; message = ''; labels = []; attachments = []; screenshot = null; annotations = []; element = null
      severity = 'medium'; clientId = generateClientId(); labelInput = ''
      view = 'done'
      render()
      loadMine()
    } catch {
      toast("Couldn't send feedback. Your draft is saved.")
    } finally {
      busy = false
      render()
    }
  }

  // --- render ---
  const render = () => {
    panel.innerHTML = ''
    panel.append(
      h('div', { class: 'ob-handle' }, h('div')),
      h('div', { class: 'ob-head' },
        h('div', { class: 'ob-title' }, view === 'mine' ? S.myFeedback : S.sendFeedback),
        h('button', { class: 'ob-close', 'aria-label': 'Close', html: I.x, onclick: () => { open = false; panel.style.display = 'none'; pill.focus() } }),
      ),
    )
    if (cfg.threads && cfg.identity.userId) {
      panel.append(
        h('div', { class: 'ob-tabs' },
          h('button', { class: 'ob-tab', 'aria-selected': view !== 'mine' ? 'true' : 'false', onclick: () => { view = 'form'; render() } }, S.newFeedback),
          h('button', { class: 'ob-tab', 'aria-selected': view === 'mine' ? 'true' : 'false', onclick: () => { view = 'mine'; markRead(); loadMine() } }, `${S.myFeedback}${unread > 0 ? ` (${unread})` : ''}`),
        ),
      )
    }
    if (view === 'mine') { panel.append(renderMine()); return }
    if (view === 'done') { panel.append(renderDone()); return }
    panel.append(renderForm())
    panel.append(h('div', { class: 'ob-sr-only', role: 'status', 'aria-live': 'polite' }, busy ? S.sending : ''))
    if (window.matchMedia('(pointer: fine)').matches) {
      const ta = panel.querySelector('[data-autofocus]') as HTMLElement | null
      ta?.focus()
    }
  }

  const renderForm = () => {
    const body = h('div', { class: 'ob-body' })
    body.append(
      h('div', {},
        h('div', { class: 'ob-label' }, S.whatWentWrong),
        h('textarea', { class: 'ob-textarea ob-hero', placeholder: S.describePlaceholder, maxlength: '5000', 'data-autofocus': '1', oninput: (e: Event) => { message = (e.target as HTMLTextAreaElement).value; saveDraft() } }, message),
      ),
    )
    body.append(
      h('div', { class: 'ob-toolbar' },
        h('button', { class: 'ob-tool', html: I.camera, onclick: capture }, S.screenshot),
        h('button', { class: 'ob-tool', html: I.crosshair, onclick: startInspect }, S.pickElement),
        h('button', { class: 'ob-tool', html: I.paperclip, onclick: () => fileInput.click() }, S.attach),
      ),
    )
    if (screenshot || element || attachments.length) {
      const cards = h('div', { style: 'display:flex;flex-direction:column;gap:8px' })
      if (screenshot) {
        const actions = [h('button', { class: 'ob-link', html: I.trash, onclick: () => { screenshot = null; annotations = []; render() } }, 'Remove')]
        if (cfg.annotate) actions.unshift(h('button', { class: 'ob-link', html: I.pen, onclick: () => renderEditor() }, S.annotate))
        cards.append(
          h('div', { class: 'ob-card' },
            h('img', { src: screenshot, alt: 'Captured screenshot' }),
            h('div', { style: 'flex:1;min-width:0' },
              h('div', { class: 'ob-card-name' }, S.screenshot),
              h('div', { class: 'ob-card-actions' }, ...actions),
            ),
          ),
        )
      }
      if (element) {
        cards.append(
          h('div', { class: 'ob-card' },
            h('div', { style: 'flex:1;min-width:0' },
              h('div', { class: 'ob-card-name' }, 'Element'),
              h('div', { class: 'ob-card-sub' }, elLabel(element)),
            ),
            h('button', { class: 'ob-remove', 'aria-label': 'Remove element', html: I.trash, onclick: () => { element = null; render() } }),
          ),
        )
      }
      for (const a of attachments) {
        cards.append(
          h('div', { class: 'ob-card' },
            h('div', { style: 'flex:1;min-width:0' }, h('div', { class: 'ob-card-name' }, a.name)),
            h('button', { class: 'ob-remove', 'aria-label': `Remove ${a.name}`, html: I.trash, onclick: () => { attachments = attachments.filter((x) => x !== a); render() } }),
          ),
        )
      }
      body.append(cards)
    }

    if (cfg.form) {
      body.append(
        h('button', { class: 'ob-disclosure', 'aria-expanded': showDetails ? 'true' : 'false', onclick: () => { showDetails = !showDetails; render() } },
          showDetails ? S.hideDetails : S.addDetails,
        ),
      )
      if (showDetails) {
        body.append(
          h('div', {},
            h('div', { class: 'ob-label' }, S.type),
            h('div', { class: 'ob-chips' }, ...TYPES.map((t) =>
              h('button', { class: 'ob-chip', 'aria-pressed': type === t ? 'true' : 'false', onclick: () => { type = t; saveDraft(); render() } }, t),
            )),
          ),
          h('div', {},
            h('div', { class: 'ob-label' }, S.severity),
            h('div', { class: 'ob-chips' }, ...SEVERITIES.map((s) =>
              h('button', { class: 'ob-chip', 'aria-pressed': severity === s ? 'true' : 'false', onclick: () => { severity = s; saveDraft(); render() } }, s),
            )),
          ),
          h('div', {},
            h('div', { class: 'ob-label' }, S.title),
            h('input', { class: 'ob-input', placeholder: 'One-line summary', maxlength: '160', value: title, oninput: (e: Event) => { title = (e.target as HTMLInputElement).value; saveDraft() } }),
          ),
          h('div', {},
            h('div', { class: 'ob-label' }, S.labels),
            h('div', { class: 'ob-chips' },
              ...labels.map((l) =>
                h('span', { class: 'ob-chip' }, l, ' ', h('button', { class: 'ob-remove', 'aria-label': `Remove ${l}`, html: I.x, onclick: () => { labels = labels.filter((x) => x !== l); saveDraft(); render() } })),
              ),
              h('input', {
                class: 'ob-label-add', type: 'text', placeholder: S.addLabelPlaceholder, value: labelInput,
                oninput: (e: Event) => { labelInput = (e.target as HTMLInputElement).value },
                onkeydown: (e: KeyboardEvent) => {
                  if (e.key === 'Enter' && labelInput.trim()) {
                    const v = labelInput.trim()
                    if (!labels.includes(v)) { labels = [...labels, v]; saveDraft() }
                    labelInput = ''
                    render()
                  }
                },
              }),
            ),
          ),
          h('div', {},
            h('div', { class: 'ob-label' }, S.email),
            h('input', { class: 'ob-input', type: 'email', placeholder: 'you@example.com', value: email, oninput: (e: Event) => { email = (e.target as HTMLInputElement).value; saveDraft() } }),
          ),
        )
      }
    }

    body.append(
      h('button', { class: 'ob-submit', disabled: !message.trim() || busy ? 'true' : null, html: busy ? I.spinner : I.send, onclick: submit }, busy ? S.sending : S.send),
    )
    return body
  }

  const renderDone = () =>
    h('div', { class: 'ob-done' },
      h('div', { class: 'ob-done-icon', html: I.check }),
      h('div', { class: 'ob-done-title' }, S.feedbackReceived),
      h('div', { class: 'ob-done-sub' }, S.followUpdates),
      h('div', { class: 'ob-done-actions' },
        cfg.threads && cfg.identity.userId ? h('button', { class: 'ob-btn', onclick: () => { view = 'mine'; loadMine() } }, S.viewReport) : null,
        h('button', { class: 'ob-btn ob-btn-primary', onclick: () => { view = 'form'; render() } }, S.sendAnother),
      ),
    )

  const renderMine = () => {
    if (threads.length === 0) {
      return h('div', { class: 'ob-empty' }, S.noFeedback)
    }
    const list = h('div', { class: 'ob-body', style: 'gap:10px' })
    for (const t of threads) {
      const statusColor = t.status === 'resolved' ? '#16a34a' : t.status === 'reviewed' ? '#2563eb' : '#d97706'
      const thread = h('div', { class: 'ob-thread' },
        h('div', { class: 'ob-thread-msg' }, t.message),
        h('div', { class: 'ob-thread-meta' },
          h('span', { class: 'ob-pill-status', style: `color:${statusColor};background:${statusColor}1a` }, t.status),
          ` ${t.type} · ${new Date(t.createdAt).toLocaleDateString()}`,
        ),
      )
      for (const r of t.replies) {
        thread.append(h('div', { class: 'ob-reply' },
          h('div', { class: 'ob-reply-body' }, r.body),
          h('div', { class: 'ob-reply-meta' }, `${r.authorName} · ${new Date(r.createdAt).toLocaleString()}`),
        ))
      }
      if (!t.replies.length && t.comment) {
        thread.append(h('div', { class: 'ob-reply' },
          h('div', { class: 'ob-reply-body' }, t.comment),
          h('div', { class: 'ob-reply-meta' }, 'Support'),
        ))
      }
      const replyInput = h('input', { class: 'ob-input', type: 'text', placeholder: S.replyPlaceholder })
      const sendBtn = h('button', { class: 'ob-reply-send' }, S.reply)
      sendBtn.addEventListener('click', () => {
        const v = replyInput.value.trim()
        if (!v) return
        replyInput.value = ''
        postReply(t.id, v, () => render())
      })
      thread.append(h('div', { class: 'ob-reply-box' }, replyInput, sendBtn))
      list.append(thread)
    }
    return list
  }

  // --- one-stage crop + annotate editor ---
  const renderEditor = () => {
    annotateOverlay.innerHTML = ''
    annotateOverlay.style.display = 'flex'
    const doneBtn = h('button', { class: 'ob-btn ob-btn-primary', html: I.check }, S.done)
    annotateOverlay.append(
      h('div', { class: 'ob-annotate-head' }, h('div', { class: 'ob-annotate-title' }, S.annotate), doneBtn),
    )
    const body = h('div', { class: 'ob-annotate-body' })
    const tools = h('div', { class: 'ob-annotate-tools' })
    const stage = h('div', { class: 'ob-annotate-stage' })
    const img = new Image()
    const canvas = document.createElement('canvas')
    const cropBox = h('div', { class: 'ob-crop-box', style: 'display:none' })
    stage.append(img, canvas, cropBox)
    body.append(tools, stage)
    annotateOverlay.append(body)

    let annotator: ReturnType<typeof createAnnotator> | null = null
    let tool: Tool = 'pen'
    let color = ANNOT_COLORS[0]!
    let size = ANNOT_SIZES[0]!
    let cropMode = false
    let cropStart: { x: number; y: number } | null = null

    const setColor = (c: string) => { color = c; annotator?.setColor(c); rebuildTools() }
    const setSize = (n: number) => { size = n; annotator?.setSize(n); rebuildTools() }
    const setTool = (t: Tool) => { tool = t; annotator?.setTool(t); cropMode = false; rebuildTools() }

    const rebuildTools = () => {
      tools.innerHTML = ''
      for (const [t, label] of TOOLS) {
        tools.append(h('button', { class: 'ob-atool', 'aria-pressed': tool === t && !cropMode ? 'true' : 'false', onclick: () => setTool(t) }, label))
      }
      for (const c of ANNOT_COLORS) {
        tools.append(h('button', { class: 'ob-aswatch', style: `background:${c}`, 'aria-label': `Color ${c}`, 'aria-pressed': color === c ? 'true' : 'false', onclick: () => setColor(c) }))
      }
      for (const n of ANNOT_SIZES) {
        tools.append(h('button', { class: 'ob-atool', 'aria-pressed': size === n ? 'true' : 'false', onclick: () => setSize(n) }, String(n)))
      }
      tools.append(h('button', { class: 'ob-atool', 'aria-pressed': cropMode ? 'true' : 'false', onclick: () => { cropMode = !cropMode; cropStart = null; cropBox.style.display = 'none'; rebuildTools() } }, S.crop))
      tools.append(h('button', { class: 'ob-atool', onclick: () => annotator?.undo() }, 'Undo'))
      tools.append(h('button', { class: 'ob-atool', onclick: () => annotator?.clear() }, 'Clear'))
    }
    rebuildTools()

    const inlineText = (p: { x: number; y: number }): Promise<string> =>
      new Promise((resolve) => {
        const input = h('input', { class: 'ob-text-input', type: 'text', placeholder: 'Add text', style: `left:${p.x}px;top:${p.y}px` }) as HTMLInputElement
        stage.append(input)
        input.focus()
        let settled = false
        const commit = () => {
          if (settled) return
          settled = true
          const t = input.value.trim()
          input.remove()
          resolve(t)
        }
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') commit()
          else if (e.key === 'Escape') { settled = true; input.remove(); resolve('') }
        })
        input.addEventListener('blur', commit)
      })

    img.onload = () => {
      const maxW = Math.min(1200, (window.innerWidth || 1024) - 32)
      const maxH = Math.min(800, (window.innerHeight || 768) - 120)
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight)
      const w = Math.max(1, Math.round(img.naturalWidth * scale))
      const hh = Math.max(1, Math.round(img.naturalHeight * scale))
      img.style.width = `${w}px`
      img.style.height = `${hh}px`
      canvas.style.width = `${w}px`
      canvas.style.height = `${hh}px`
      stage.dataset.scale = String(scale)
      annotator = createAnnotator(canvas, { color, size, requestText: inlineText })
      annotator.setTool(tool)
    }
    img.src = screenshot ?? ''

    const stageRect = () => stage.getBoundingClientRect()
    stage.addEventListener('mousedown', (e) => {
      if (!cropMode) return
      const r = stageRect()
      cropStart = { x: e.clientX - r.left, y: e.clientY - r.top }
      cropBox.style.display = 'block'
      cropBox.style.left = `${cropStart.x}px`
      cropBox.style.top = `${cropStart.y}px`
      cropBox.style.width = '0px'
      cropBox.style.height = '0px'
    })
    stage.addEventListener('mousemove', (e) => {
      if (!cropMode || !cropStart) return
      const r = stageRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      cropBox.style.left = `${Math.min(cropStart.x, x)}px`
      cropBox.style.top = `${Math.min(cropStart.y, y)}px`
      cropBox.style.width = `${Math.abs(x - cropStart.x)}px`
      cropBox.style.height = `${Math.abs(y - cropStart.y)}px`
    })
    stage.addEventListener('mouseup', () => {
      if (!cropMode || !cropStart) return
      const scale = Number(stage.dataset.scale || 1)
      const bx = parseFloat(cropBox.style.left || '0') / scale
      const by = parseFloat(cropBox.style.top || '0') / scale
      const bw = parseFloat(cropBox.style.width || '0') / scale
      const bh = parseFloat(cropBox.style.height || '0') / scale
      cropStart = null
      cropBox.style.display = 'none'
      cropMode = false
      rebuildTools()
      if (bw < 4 || bh < 4) return
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(bw))
      c.height = Math.max(1, Math.round(bh))
      const ctx = c.getContext('2d')
      if (ctx) ctx.drawImage(img, bx, by, bw, bh, 0, 0, c.width, c.height)
      screenshot = c.toDataURL('image/jpeg', 0.85)
      renderEditor()
    })

    doneBtn.addEventListener('click', () => {
      annotations = annotator?.strokes() ?? []
      if (canvas.width) screenshot = canvas.toDataURL('image/jpeg', 0.8)
      annotateOverlay.style.display = 'none'
      render()
    })
  }

  const renderConfirm = () => {
    confirmBox.innerHTML = ''
    confirmBox.style.display = 'block'
    confirmBox.append(
      h('div', { class: 'ob-confirm-label' }, 'Selected element'),
      h('div', { class: 'ob-confirm-el' }, elLabel(pendingElement)),
      h('div', { class: 'ob-confirm-actions' },
        h('button', { class: 'ob-btn ob-btn-primary', html: I.check, onclick: () => { element = pendingElement; pendingElement = null; confirmBox.style.display = 'none'; open = true; panel.style.display = 'flex'; render() } }, 'Use element'),
        h('button', { class: 'ob-btn', onclick: () => { pendingElement = null; confirmBox.style.display = 'none'; startInspect() } }, 'Try again'),
        h('button', { class: 'ob-btn', onclick: () => { pendingElement = null; confirmBox.style.display = 'none'; open = true; panel.style.display = 'flex'; render() } }, 'Cancel'),
      ),
    )
  }

  // --- focus trap for the panel dialog ---
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return
    const focusables = Array.from(panel.querySelectorAll<HTMLElement>('button, input, textarea, select, [tabindex]:not([tabindex="-1"])')).filter((el) => !el.hasAttribute('disabled'))
    if (focusables.length === 0) return
    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  })

  // --- breadcrumb listeners ---
  document.addEventListener('click', (e) => {
    const el = e.target as Element | null
    if (el) pushBreadcrumb('click', elLabel(el) || el.tagName.toLowerCase())
  }, true)
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter') pushBreadcrumb('keydown', 'Enter') }, true)

  // --- pill click + escape ---
  pill.addEventListener('click', () => {
    open = !open
    panel.style.display = open ? 'flex' : 'none'
    if (open) render()
  })

  const onEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    if (open) { open = false; panel.style.display = 'none'; pill.focus() }
    else if (annotateOverlay.style.display === 'flex') { annotateOverlay.style.display = 'none'; open = true; panel.style.display = 'flex'; render() }
  }
  document.addEventListener('keydown', onEscape)

  loadMine()

  return {
    config: cfg,
    captureNow: startInspect,
    destroy: () => {
      host.remove()
      overlayStyle.remove()
      highlight.remove()
      inspectPill.remove()
      confirmBox.remove()
      annotateOverlay.remove()
      fileInput.remove()
      document.removeEventListener('pointermove', onHover, true)
      document.removeEventListener('pointerdown', onPick, true)
      document.removeEventListener('contextmenu', onPick, true)
      document.removeEventListener('keydown', onEscape)
      consoleCap?.stop()
      networkCap?.stop()
    },
  }
}
