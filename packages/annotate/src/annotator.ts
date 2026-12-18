import type { Point, Stroke, Tool } from './types'
import { newStroke } from './strokes'
import { renderStroke } from './render'

export interface AnnotatorOptions {
  color?: string
  size?: number
  /** Called for the text tool; return the label, or null/'' to cancel placement. */
  requestText?: (at: Point) => string | null | Promise<string | null>
  onStroke?: (stroke: Stroke) => void
}

export interface Annotator {
  setTool: (tool: Tool) => void
  setColor: (color: string) => void
  setSize: (size: number) => void
  clear: () => void
  undo: () => void
  strokes: () => Stroke[]
  setStrokes: (s: Stroke[]) => void
  toDataURL: (type?: string, quality?: number) => string | null
  destroy: () => void
}

/** Map a pointer event to a local (CSS-pixel) point relative to an element rect.
 *  Exported for unit testing; the live annotator also accounts for devicePixelRatio. */
export function toLocalPoint(
  e: { clientX: number; clientY: number },
  rect: { left: number; top: number },
): Point {
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

export function createAnnotator(canvas: HTMLCanvasElement, opts: AnnotatorOptions = {}): Annotator {
  let tool: Tool = 'pen'
  let color = opts.color ?? '#e11d48'
  let size = opts.size ?? 3
  let strokes: Stroke[] = []
  let current: Stroke | null = null
  let drawing = false

  const ctx = canvas.getContext('2d')

  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1

  function resize(): void {
    if (!canvas.parentElement && !canvas.isConnected) return
    const span = canvas.parentElement ?? document.body
    const rect = span.getBoundingClientRect()
    const w = Math.max(1, Math.floor(canvas.clientWidth || rect.width || canvas.width))
    const h = Math.max(1, Math.floor(canvas.clientHeight || rect.height || canvas.height))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function redraw(): void {
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const s of strokes) renderStroke(ctx, s)
    if (current) renderStroke(ctx, current)
  }

  function localPoint(e: { clientX: number; clientY: number }): Point {
    const rect = canvas.getBoundingClientRect()
    return toLocalPoint(e, rect)
  }

  function onDown(e: PointerEvent): void {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const p = localPoint(e)
    if (tool === 'text') {
      // Stop the browser's default mousedown focus-snatch, which would blur the
      // inline text input the moment requestText focuses it.
      e.preventDefault()
      const label = opts.requestText
        ? Promise.resolve(opts.requestText(p)).then((t) => {
            if (t) {
              const s = newStroke('text', color, size, p, t)
              strokes.push(s)
              opts.onStroke?.(s)
              redraw()
            }
          })
        : (() => {
            const s = newStroke('text', color, size, p, '')
            strokes.push(s)
            opts.onStroke?.(s)
            redraw()
          })()
      void label
      return
    }
    drawing = true
    current = newStroke(tool, color, size, p)
    canvas.setPointerCapture?.(e.pointerId)
  }

  function onMove(e: PointerEvent): void {
    if (!drawing || !current) return
    current.points.push(localPoint(e))
    redraw()
  }

  function onUp(): void {
    if (!drawing || !current) return
    drawing = false
    strokes.push(current)
    opts.onStroke?.(current)
    current = null
    redraw()
  }

  canvas.style.touchAction = 'none'
  canvas.addEventListener('pointerdown', onDown as EventListener)
  canvas.addEventListener('pointermove', onMove as EventListener)
  canvas.addEventListener('pointerup', onUp as EventListener)
  canvas.addEventListener('pointercancel', onUp as EventListener)
  resize()

  return {
    setTool: (t) => {
      tool = t
    },
    setColor: (c) => {
      color = c
    },
    setSize: (n) => {
      size = n
    },
    clear: () => {
      strokes = []
      current = null
      redraw()
    },
    undo: () => {
      strokes.pop()
      redraw()
    },
    strokes: () => strokes.slice(),
    setStrokes: (s) => {
      strokes = s.slice()
      redraw()
    },
    toDataURL: (type = 'image/png', quality?: number) => {
      try {
        return canvas.toDataURL(type, quality)
      } catch {
        return null // tainted canvas
      }
    },
    destroy: () => {
      canvas.removeEventListener('pointerdown', onDown as EventListener)
      canvas.removeEventListener('pointermove', onMove as EventListener)
      canvas.removeEventListener('pointerup', onUp as EventListener)
      canvas.removeEventListener('pointercancel', onUp as EventListener)
    },
  }
}
