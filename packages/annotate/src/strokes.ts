import type { Point, Stroke, Tool } from './types'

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

/** Parse a serialized stroke list; silently drops malformed entries. */
export function deserializeStrokes(json: string): Stroke[] {
  try {
    const arr = JSON.parse(json) as unknown[]
    if (!Array.isArray(arr)) return []
    const out: Stroke[] = []
    for (const raw of arr) {
      const s = raw as Partial<Stroke>
      if (
        s && typeof s.tool === 'string' && Array.isArray(s.points) &&
        typeof s.color === 'string' && typeof s.size === 'number'
      ) {
        out.push({
          id: String(s.id ?? crypto?.randomUUID?.() ?? Math.random()),
          tool: s.tool as Tool,
          color: s.color,
          size: s.size,
          points: s.points as Point[],
          text: s.text,
        })
      }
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
