import { describe, it, expect } from 'vitest'
import {
  toLocalPoint,
  newStroke,
  serializeStrokes,
  deserializeStrokes,
  strokeBounds,
  renderStroke,
} from '../src/index'

describe('toLocalPoint', () => {
  it('maps client coords relative to a rect', () => {
    expect(toLocalPoint({ clientX: 150, clientY: 90 }, { left: 100, top: 50 })).toEqual({ x: 50, y: 40 })
  })
  it('handles zero offsets', () => {
    expect(toLocalPoint({ clientX: 7, clientY: 8 }, { left: 0, top: 0 })).toEqual({ x: 7, y: 8 })
  })
})

describe('stroke model', () => {
  it('creates a stroke with unique ids', () => {
    const a = newStroke('pen', '#f00', 3, { x: 0, y: 0 })
    const b = newStroke('box', '#00f', 5, { x: 1, y: 1 })
    expect(a.id).not.toBe(b.id)
    expect(a.points).toEqual([{ x: 0, y: 0 }])
  })

  it('round-trips through serialize/deserialize', () => {
    const strokes = [
      newStroke('pen', '#111', 2, { x: 0, y: 0 }),
      newStroke('arrow', '#222', 4, { x: 10, y: 10 }, 'here'),
    ]
    strokes[0]!.points.push({ x: 5, y: 5 })
    const json = serializeStrokes(strokes)
    const back = deserializeStrokes(json)
    expect(back).toHaveLength(2)
    expect(back[0]).toMatchObject({ tool: 'pen', color: '#111', points: [{ x: 0, y: 0 }, { x: 5, y: 5 }] })
    expect(back[1]).toMatchObject({ tool: 'arrow', text: 'here' })
  })

  it('returns [] on malformed input', () => {
    expect(deserializeStrokes('not json')).toEqual([])
    expect(deserializeStrokes('[{"tool":123}]')).toEqual([])
  })

  it('rejects unknown tools and non-finite points', () => {
    expect(deserializeStrokes('[{"tool":"bomb","color":"#000","size":1,"points":[]}]')).toEqual([])
    const out = deserializeStrokes(
      '[{"tool":"pen","color":"#000","size":1,"points":[{"x":0,"y":0},{"x":"NaN","y":null},{"x":null,"y":5}]}]',
    )
    // only the numeric point survives
    expect(out[0]?.points).toEqual([{ x: 0, y: 0 }])
  })

  it('caps the point count', () => {
    const pts = Array.from({ length: 20000 }, (_, i) => ({ x: i, y: 0 }))
    const out = deserializeStrokes(JSON.stringify([{ tool: 'pen', color: '#000', size: 1, points: pts }]))
    expect(out[0]?.points.length).toBe(10000)
  })
})

describe('strokeBounds', () => {
  it('computes axis-aligned bounds', () => {
    const s = newStroke('pen', '#000', 1, { x: 3, y: 9 })
    s.points.push({ x: -4, y: 2 })
    expect(strokeBounds(s)).toEqual({ x0: -4, y0: 2, x1: 3, y1: 9 })
  })
})

describe('renderStroke', () => {
  it('does not throw when given a recording context stub (surface exercised)', () => {
    const calls: string[] = []
    const ctx = new Proxy({} as CanvasRenderingContext2D, {
      get: (_t, key) => {
        if (key === 'beginPath' || key === 'stroke' || key === 'save' || key === 'restore') {
          return () => {
            calls.push(String(key))
          }
        }
        return () => undefined
      },
      set: () => true,
    })
    const s = newStroke('pen', '#000', 2, { x: 0, y: 0 })
    s.points.push({ x: 1, y: 1 })
    expect(() => renderStroke(ctx, s)).not.toThrow()
    expect(calls).toContain('beginPath')
  })
})
