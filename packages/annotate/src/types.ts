/** Drawing primitives: a stroke is a data record first; rendering is a thin pass
 *  over strokes. Keeping them serializable lets reports embed the annotation as
 *  JSON (replayable) instead of a dead screenshot overlay. */

export type Tool = 'pen' | 'arrow' | 'box' | 'ellipse' | 'text'

export interface Point {
  x: number
  y: number
}

export interface Stroke {
  id: string
  tool: Tool
  color: string
  size: number
  points: Point[]
  text?: string
}
