/**
 * @overbug/annotate
 *
 * Zero-dependency canvas annotation: pen, arrow, box, ellipse, text. Strokes are
 * first-class data (serializable for replay / report embedding), rendering is a
 * thin pass. Works over a live page or a static screenshot canvas.
 */

export { createAnnotator, toLocalPoint, type Annotator, type AnnotatorOptions } from './annotator'
export { renderStroke } from './render'
export { newStroke, serializeStrokes, deserializeStrokes, strokeBounds } from './strokes'
export type { Stroke, Point, Tool } from './types'
