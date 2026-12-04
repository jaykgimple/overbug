import type { Stroke } from './types'

/** Draw a single stroke onto a 2D context. Pure rendering; no state. */
export function renderStroke(ctx: CanvasRenderingContext2D, s: Stroke): void {
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.fillStyle = s.color
  ctx.lineWidth = s.size
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const [a, b] = [s.points[0], s.points[s.points.length - 1]]
  if (!a || !b) return

  switch (s.tool) {
    case 'pen': {
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i]!.x, s.points[i]!.y)
      ctx.stroke()
      break
    }
    case 'arrow': {
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const head = Math.max(8, s.size * 4)
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(b.x, b.y)
      ctx.lineTo(b.x - head * Math.cos(angle - Math.PI / 6), b.y - head * Math.sin(angle - Math.PI / 6))
      ctx.moveTo(b.x, b.y)
      ctx.lineTo(b.x - head * Math.cos(angle + Math.PI / 6), b.y - head * Math.sin(angle + Math.PI / 6))
      ctx.stroke()
      break
    }
    case 'box': {
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const w = Math.abs(b.x - a.x)
      const h = Math.abs(b.y - a.y)
      ctx.strokeRect(x, y, w, h)
      break
    }
    case 'ellipse': {
      const x = Math.min(a.x, b.x)
      const y = Math.min(a.y, b.y)
      const w = Math.abs(b.x - a.x)
      const h = Math.abs(b.y - a.y)
      ctx.beginPath()
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'text': {
      ctx.font = `${Math.max(11, s.size * 4)}px system-ui, sans-serif`
      ctx.fillText(s.text ?? '', a.x, a.y)
      break
    }
  }
  ctx.restore()
}
