import { resolveConfig, type ResolvedConfig } from './config'
import { assembleReport, submitReport, generateClientId, type CollectedRuntime, type FormState } from './report'
import type { WidgetConfig, Attachment, Thread, FeedbackType, Severity } from './types'
import { captureConsole, captureNetwork, screenshotViewport } from '@overbug/capture'
import { createAnnotator } from '@overbug/annotate'
import type { Tool, Stroke } from '@overbug/annotate'
import { fingerprint, elementLabel } from '@overbug/core'
import { CSS } from './styles'
import * as I from './icons'

const TYPES: FeedbackType[] = ['general', 'bug', 'feature', 'idea', 'ux', 'content', 'other']
const SEVERITIES: Severity[] = ['low', 'medium', 'high', 'critical']
const ANNOT_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8']
const TOOLS: [Tool, string][] = [['pen', 'Pen'], ['arrow', 'Arrow'], ['box', 'Box'], ['text', 'Text']]
const DRAFT_KEY = 'overbug-draft'

export interface OverbugInstance {
  destroy: () => void
  captureNow: () => void
  config: ResolvedConfig
}

/** Tiny DOM builder. */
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
  const consoleCap = cfg.enableConsole ? captureConsole() : null
  const networkCap = cfg.enableNetwork ? captureNetwork() : null
  const runtime: CollectedRuntime = { console: [], errors: [], network: [] }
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
  let annotating = false
  let inspecting = false
  let pendingElement: Element | null = null
  let clientId = generateClientId()
  let showDetails = false

  // --- shadow DOM ---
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

  const pill = h('button', { class: 'ob-pill', 'aria-label': 'Report a bug', html: I.bug })
  const badge = h('span', { class: 'ob-badge', style: 'display:none' })
  pill.append(badge)
  shadow.append(pill)

  const panel = h('div', { class: 'ob-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Feedback' })
  panel.style.display = 'none'
  shadow.append(panel)
  document.body.append(host)

  // --- overlays (appended to the page so they escape the shadow) ---
  const inspectPill = h('div', { class: 'ob-inspect', style: 'display:none' }, 'Tap or click an element to select it · Esc to cancel')
  const confirmBox = h('div', { class: 'ob-confirm', style: 'display:none' })
  const annotateOverlay = h('div', { class: 'ob-annotate', style: 'display:none' })
  const cropOverlay = h('div', { class: 'ob-annotate', style: 'display:none' })
  const highlight = document.createElement('div')
  highlight.style.cssText = `position:fixed;pointer-events:none;box-shadow:0 0 0 2px ${theme.accent};background:${theme.accent}14;transition:all .08s ease;display:none;z-index:2147483002;`
  document.body.append(inspectPill, confirmBox, annotateOverlay, cropOverlay, highlight)

  const toast = (msg: string) => {
    const t = h('div', { class: 'ob-inspect' }, msg)
    document.body.append(t)
    setTimeout(() => t.remove(), 2600)
  }

  const api = (path: string) => `${cfg.endpoint ?? ''}${path}`

  // --- threads ---
  const loadMine = async () => {
    if (!cfg.endpoint || !cfg.identity.userId || !cfg.threads) return
    try {
      const res = await fetch(api(`/api/mine?userId=${encodeURIComponent(cfg.identity.userId)}`))
      if (!res.ok) return
      const data = (await res.json()) as { threads: Thread[]; unread: number }
      threads = data.threads ?? []
      unread = data.unread ?? 0
      badge.style.display = unread > 0 ? 'flex' : 'none'
      badge.textContent = unread > 99 ? '99+' : String(unread)
      pill.setAttribute('aria-label', unread > 0 ? `Report a bug, ${unread} unread replies` : 'Report a bug')
      if (view === 'mine') render()
    } catch {
      /* ignore */
    }
  }

  const markRead = async () => {
    if (!cfg.endpoint || !cfg.identity.userId) return
    try {
      await fetch(api(`/api/mine/read?userId=${encodeURIComponent(cfg.identity.userId)}`), { method: 'POST' })
    } catch {
      /* ignore */
    }
    unread = 0
    badge.style.display = 'none'
  }

  // --- draft recovery ---
  const saveDraft = () => {
    try {
      const d = { type, severity, title, message, labels, email }
      if (message.trim() || title.trim() || labels.length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d))
      else localStorage.removeItem(DRAFT_KEY)
    } catch {
      /* ignore */
    }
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
    } catch {
      /* ignore */
    }
  }
  restoreDraft()

  // --- capture ---
  const capture = async () => {
    if (busy) return
    busy = true
    render()
    try {
      const dataUrl = await screenshotViewport()
      if (dataUrl) {
        screenshot = dataUrl
        annotations = []
        annotating = true
        renderCrop()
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

  // --- element picker ---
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
    document.removeEventListener('mousemove', onHover, true)
    document.removeEventListener('click', onPick, true)
    document.removeEventListener('contextmenu', onPick, true)
    document.removeEventListener('keydown', onCancel, true)
  }
  const onHover = (e: MouseEvent) => {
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
    document.addEventListener('mousemove', onHover, true)
    document.addEventListener('click', onPick, true)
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
      severity = 'medium'; clientId = generateClientId()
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
        h('div', { class: 'ob-title' }, view === 'mine' ? 'My feedback' : 'Send feedback'),
        h('button', { class: 'ob-close', 'aria-label': 'Close', html: I.x, onclick: () => { open = false; panel.style.display = 'none' } }),
      ),
    )
    if (cfg.threads && cfg.identity.userId) {
      panel.append(
        h('div', { class: 'ob-tabs' },
          h('button', { class: 'ob-tab', 'aria-selected': view !== 'mine' ? 'true' : 'false', onclick: () => { view = 'form'; render() } }, 'New feedback'),
          h('button', { class: 'ob-tab', 'aria-selected': view === 'mine' ? 'true' : 'false', onclick: () => { view = 'mine'; markRead(); loadMine() } }, `My feedback${unread > 0 ? ` (${unread})` : ''}`),
        ),
      )
    }
    if (view === 'mine') { panel.append(renderMine()); return }
    if (view === 'done') { panel.append(renderDone()); return }
    panel.append(renderForm())
    if (window.matchMedia('(pointer: fine)').matches) {
      const ta = panel.querySelector('[data-autofocus]') as HTMLElement | null
      ta?.focus()
    }
  }

  const renderForm = () => {
    const body = h('div', { class: 'ob-body' })

    // Comment hero: the only required field, first and focused.
    body.append(
      h('div', {},
        h('div', { class: 'ob-label' }, 'What went wrong?'),
        h('textarea', { class: 'ob-textarea ob-hero', placeholder: 'Describe the issue or idea...', maxlength: '5000', 'data-autofocus': '1', oninput: (e: Event) => { message = (e.target as HTMLTextAreaElement).value; saveDraft() } }, message),
      ),
    )

    // Capture toolbar: high-value, always visible.
    body.append(
      h('div', { class: 'ob-toolbar' },
        h('button', { class: 'ob-tool', html: I.camera, onclick: capture }, 'Screenshot'),
        h('button', { class: 'ob-tool', html: I.crosshair, onclick: startInspect }, 'Pick element'),
        h('button', { class: 'ob-tool', html: I.paperclip, onclick: () => fileInput.click() }, 'Attach'),
      ),
    )

    if (screenshot || element || attachments.length) {
      const cards = h('div', { style: 'display:flex;flex-direction:column;gap:8px' })
      if (screenshot) {
        cards.append(
          h('div', { class: 'ob-card' },
            h('img', { src: screenshot, alt: 'Captured screenshot' }),
            h('div', { style: 'flex:1;min-width:0' },
              h('div', { class: 'ob-card-name' }, 'Screenshot'),
              h('div', { class: 'ob-card-actions' },
                h('button', { class: 'ob-link', html: I.pen, onclick: () => { annotating = true; renderAnnotate() } }, 'Annotate'),
                h('button', { class: 'ob-link', html: I.trash, onclick: () => { screenshot = null; annotations = []; render() } }, 'Remove'),
              ),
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

    // Progressive disclosure: optional metadata behind "Add details".
    body.append(
      h('button', { class: 'ob-disclosure', 'aria-expanded': showDetails ? 'true' : 'false', onclick: () => { showDetails = !showDetails; render() } },
        showDetails ? 'Hide details' : 'Add details (type, severity, title, labels)',
      ),
    )
    if (showDetails) {
      body.append(
        h('div', {},
          h('div', { class: 'ob-label' }, 'Type'),
          h('div', { class: 'ob-chips' }, ...TYPES.map((t) =>
            h('button', { class: 'ob-chip', 'aria-pressed': type === t ? 'true' : 'false', onclick: () => { type = t; saveDraft(); render() } }, t),
          )),
        ),
        h('div', {},
          h('div', { class: 'ob-label' }, 'Severity'),
          h('div', { class: 'ob-chips' }, ...SEVERITIES.map((s) =>
            h('button', { class: 'ob-chip', 'aria-pressed': severity === s ? 'true' : 'false', onclick: () => { severity = s; saveDraft(); render() } }, s),
          )),
        ),
        h('div', {},
          h('div', { class: 'ob-label' }, 'Title (optional)'),
          h('input', { class: 'ob-input', placeholder: 'One-line summary', maxlength: '160', value: title, oninput: (e: Event) => { title = (e.target as HTMLInputElement).value; saveDraft() } }),
        ),
        h('div', {},
          h('div', { class: 'ob-label' }, 'Labels (optional)'),
          h('div', { class: 'ob-chips' }, ...labels.map((l) =>
            h('span', { class: 'ob-chip' }, l, ' ', h('button', { class: 'ob-remove', 'aria-label': `Remove ${l}`, html: I.x, onclick: () => { labels = labels.filter((x) => x !== l); saveDraft(); render() } })),
          )),
        ),
        h('div', {},
          h('div', { class: 'ob-label' }, 'Your email (optional)'),
          h('input', { class: 'ob-input', type: 'email', placeholder: 'you@example.com', value: email, oninput: (e: Event) => { email = (e.target as HTMLInputElement).value; saveDraft() } }),
        ),
      )
    }

    body.append(
      h('button', { class: 'ob-submit', disabled: !message.trim() || busy ? 'true' : null, html: busy ? I.spinner : I.send, onclick: submit }, busy ? 'Sending…' : 'Send feedback'),
    )
    return body
  }

  const renderDone = () =>
    h('div', { class: 'ob-done' },
      h('div', { class: 'ob-done-icon', html: I.check }),
      h('div', { class: 'ob-done-title' }, 'Feedback received'),
      h('div', { class: 'ob-done-sub' }, 'You can follow updates and reply from My feedback.'),
      h('div', { class: 'ob-done-actions' },
        cfg.threads && cfg.identity.userId ? h('button', { class: 'ob-btn', onclick: () => { view = 'mine'; loadMine() } }, 'View report') : null,
        h('button', { class: 'ob-btn ob-btn-primary', onclick: () => { view = 'form'; render() } }, 'Send another'),
      ),
    )

  const renderMine = () => {
    if (threads.length === 0) {
      return h('div', { class: 'ob-empty' }, 'No feedback yet. Replies from our team will appear here.')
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
      list.append(thread)
    }
    return list
  }

  // --- crop step (before annotation) ---
  const renderCrop = () => {
    cropOverlay.innerHTML = ''
    cropOverlay.style.display = 'flex'
    const img = new Image()
    const stage = h('div', { class: 'ob-crop-stage' })
    const box = h('div', { class: 'ob-crop-box', style: 'display:none' })
    stage.append(img, box)
    cropOverlay.append(
      h('div', { class: 'ob-annotate-head' },
        h('div', { class: 'ob-annotate-title' }, 'Crop screenshot'),
        h('div', { style: 'display:flex;gap:8px' },
          h('button', { class: 'ob-btn', onclick: () => { cropOverlay.style.display = 'none'; renderAnnotate() } }, 'Skip'),
          h('button', { class: 'ob-btn ob-btn-primary', onclick: () => applyCrop() }, 'Crop'),
        ),
      ),
      h('div', { class: 'ob-annotate-body' }, stage),
    )

    let startX = 0
    let startY = 0
    let dragging = false
    img.onload = () => {
      const maxW = Math.min(1200, (window.innerWidth || 1024) - 32)
      const maxH = Math.min(800, (window.innerHeight || 768) - 120)
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight)
      img.style.width = `${Math.round(img.naturalWidth * scale)}px`
      img.style.height = `${Math.round(img.naturalHeight * scale)}px`
      img.dataset.scale = String(scale)
    }
    img.src = screenshot ?? ''

    stage.addEventListener('mousedown', (e) => {
      const r = stage.getBoundingClientRect()
      startX = e.clientX - r.left
      startY = e.clientY - r.top
      dragging = true
      box.style.display = 'block'
      box.style.left = `${startX}px`
      box.style.top = `${startY}px`
      box.style.width = '0px'
      box.style.height = '0px'
    })
    stage.addEventListener('mousemove', (e) => {
      if (!dragging) return
      const r = stage.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      box.style.left = `${Math.min(startX, x)}px`
      box.style.top = `${Math.min(startY, y)}px`
      box.style.width = `${Math.abs(x - startX)}px`
      box.style.height = `${Math.abs(y - startY)}px`
    })
    stage.addEventListener('mouseup', () => { dragging = false })

    const applyCrop = () => {
      const scale = Number(img.dataset.scale || 1)
      const bx = parseFloat(box.style.left || '0') / scale
      const by = parseFloat(box.style.top || '0') / scale
      const bw = parseFloat(box.style.width || '0') / scale
      const bh = parseFloat(box.style.height || '0') / scale
      if (bw < 4 || bh < 4) { cropOverlay.style.display = 'none'; renderAnnotate(); return }
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bw))
      canvas.height = Math.max(1, Math.round(bh))
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.drawImage(img, bx, by, bw, bh, 0, 0, canvas.width, canvas.height)
      screenshot = canvas.toDataURL('image/jpeg', 0.85)
      cropOverlay.style.display = 'none'
      renderAnnotate()
    }
  }

  // --- full-screen annotation ---
  const renderAnnotate = () => {
    annotateOverlay.innerHTML = ''
    annotateOverlay.style.display = 'flex'
    const doneBtn = h('button', { class: 'ob-btn ob-btn-primary', html: I.check }, 'Done')
    annotateOverlay.append(
      h('div', { class: 'ob-annotate-head' }, h('div', { class: 'ob-annotate-title' }, 'Annotate screenshot'), doneBtn),
    )
    const body = h('div', { class: 'ob-annotate-body' })
    const tools = h('div', { class: 'ob-annotate-tools' })
    const stage = h('div', { class: 'ob-annotate-stage' })
    const img = new Image()
    const canvas = document.createElement('canvas')
    stage.append(img, canvas)
    body.append(tools, stage)
    annotateOverlay.append(body)

    let annotator: ReturnType<typeof createAnnotator> | null = null
    let tool: Tool = 'pen'

    const rebuildTools = () => {
      tools.innerHTML = ''
      for (const [t, label] of TOOLS) {
        tools.append(h('button', { class: 'ob-atool', 'aria-pressed': tool === t ? 'true' : 'false', onclick: () => { tool = t; annotator?.setTool(t); rebuildTools() } }, label))
      }
      for (const c of ANNOT_COLORS) {
        tools.append(h('button', { class: 'ob-acolor', style: `background:${c}`, onclick: () => { rebuildTools() } }))
      }
      tools.append(h('button', { class: 'ob-atool', onclick: () => annotator?.undo() }, 'Undo'))
      tools.append(h('button', { class: 'ob-atool', onclick: () => annotator?.clear() }, 'Clear'))
    }
    rebuildTools()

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
      annotator = createAnnotator(canvas, { requestText: () => window.prompt?.('Annotation label') || '' })
      annotator.setTool(tool)
    }
    img.src = screenshot ?? ''

    doneBtn.addEventListener('click', () => {
      annotations = annotator?.strokes() ?? []
      if (canvas.width) screenshot = canvas.toDataURL('image/jpeg', 0.8)
      annotating = false
      annotateOverlay.style.display = 'none'
      render()
    })
  }

  // --- render confirm ---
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

  // --- pill click ---
  pill.addEventListener('click', () => {
    open = !open
    panel.style.display = open ? 'flex' : 'none'
    if (open) render()
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) { open = false; panel.style.display = 'none' }
  })

  loadMine()

  return {
    config: cfg,
    captureNow: startInspect,
    destroy: () => {
      host.remove()
      highlight.remove()
      inspectPill.remove()
      confirmBox.remove()
      annotateOverlay.remove()
      cropOverlay.remove()
      fileInput.remove()
      consoleCap?.stop()
      networkCap?.stop()
    },
  }
}