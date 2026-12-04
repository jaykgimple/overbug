import type { Point, Stroke, Tool } from './types'

const TOOLS: Tool[] = ['pen', 'arrow', 'box', 'ellipse', 'text']
const MAX_POINTS = 10000

let counter = 0

export function newStroke(
  tool: Tool,
  color: string,
  size: number,
  start: Point,
  text?: string,
): Stroke {
  counter += 1
  return { id: `stroke-${counter}-${Date.now()}`, tool, color, size, points: [start], text }
}

/** Serialize strokes to a compact JSON string (stable field order). */
export function serializeStrokes(strokes: Stroke[]): string {
  return JSON.stringify(strokes.map((s) => ({
    id: s.id,
    tool: s.tool,
    color: s.color,
    size: s.size,
    points: s.points,
    text: s.text,
  })))
}

function validPoint(p: unknown): p is Point {
  return (
    !!p &&
    typeof (p as Point).x === 'number' &&
    Number.isFinite((p as Point).x) &&
    typeof (p as Point).y === 'number' &&
    Number.isFinite((p as Point).y)
  )
}

/** Parse a serialized stroke list; strictly validates types and silently drops
 *  malformed entries (unknown tool, non-finite points, wrong shapes). Bounds the
 *  point count so crafted input can't drive a rendering DoS on replay. */
export function deserializeStrokes(json: string): Stroke[] {
  try {
    const arr = JSON.parse(json) as unknown[]
    if (!Array.isArray(arr)) return []
    const out: Stroke[] = []
    for (const raw of arr) {
      const s = raw as Partial<Stroke> | null
      if (!s || !TOOLS.includes(s.tool as Tool) || !Array.isArray(s.points)) continue
      const points = (s.points as unknown[]).filter(validPoint).slice(0, MAX_POINTS)
      const id =
        typeof s.id === 'string' && s.id
          ? s.id
          : typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : String(Math.random())
      out.push({
        id,
        tool: s.tool as Tool,
        color: typeof s.color === 'string' ? s.color : '#e11d48',
        size: typeof s.size === 'number' && Number.isFinite(s.size) ? s.size : 3,
        points,
        text: typeof s.text === 'string' ? s.text : undefined,
      })
    }
    return out
  } catch {
    return []
  }
}

/** Axis-aligned bounds of a stroke's points (for hit-testing / culling). */
export function strokeBounds(s: Stroke): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of s.points) {
    if (p.x < x0) x0 = p.x
    if (p.y < y0) y0 = p.y
    if (p.x > x1) x1 = p.x
    if (p.y > y1) y1 = p.y
  }
  return { x0, y0, x1, y1 }
}
