import { createHash } from 'node:crypto'
import type { StoredReport, Store } from './types'

export interface HandlerOptions {
  /** CORS origin to allow. Defaults to '*' (any). Restrict for production. */
  cors?: string
  /** Optional shared secret. When set, POST and GET require it (Bearer or
   *  `x-overbug-token` header). No auth by default. */
  token?: string
  /** Max POSTs per minute per IP. 0 / omitted = unlimited. */
  rateLimitPerMinute?: number
}

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' } as const

/** Read a request body up to a cap. */
async function readBody(req: import('node:http').IncomingMessage, cap = 1024 * 1024): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > cap) throw new Error('body too large')
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}

function adminHtml(reports: StoredReport[]): string {
  const rows = reports
    .slice()
    .reverse()
    .map((r) => {
      const pretty = escapeHtml(JSON.stringify(r.payload, null, 2))
      return `<details><summary>${escapeHtml(r.id)} - ${escapeHtml(r.receivedAt)}</summary><pre>${pretty}</pre></details>`
    })
    .join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Overbug</title>
<style>body{font-family:system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px}details{border:1px solid #ddd;border-radius:8px;margin:8px 0;padding:8px 12px}summary{cursor:pointer;font-weight:600}pre{overflow-x:auto;background:#f6f6f6;padding:12px;border-radius:6px;font-size:12px}</style>
</head><body><h1>Overbug reports</h1><p>${reports.length} report(s)</p>${rows}</body></html>`
}

function clientIp(req: import('node:http').IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for']
  if (typeof fwd === 'string') return fwd.split(',')[0]!.trim()
  return req.socket?.remoteAddress ?? 'unknown'
}

/** Framework-agnostic Node request handler (workable with plain http, Express,
 *  Fastify, or any adapter). POST accepts a report; GET renders the admin view. */
export function createReportHandler(store: Store, opts: HandlerOptions = {}) {
  const cors = opts.cors ?? '*'
  const token = opts.token || null
  const limit = opts.rateLimitPerMinute ?? 0
  const hits = new Map<string, number[]>()

  const authorized = (req: import('node:http').IncomingMessage): boolean =>
    !token ||
    req.headers['authorization'] === `Bearer ${token}` ||
    req.headers['x-overbug-token'] === token

  const overLimit = (ip: string): boolean => {
    if (!limit) return false
    const now = Date.now()
    const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
    arr.push(now)
    hits.set(ip, arr)
    return arr.length > limit
  }

  return async (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    res.setHeader('Access-Control-Allow-Origin', cors)
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Overbug-Token')

    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    if (!authorized(req)) {
      res.writeHead(401, JSON_HEADERS)
      res.end(JSON.stringify({ error: 'unauthorized' }))
      return
    }

    if (req.method === 'POST') {
      if (overLimit(clientIp(req))) {
        res.writeHead(429, JSON_HEADERS)
        res.end(JSON.stringify({ error: 'too many requests' }))
        return
      }
      let body: string
      try {
        body = await readBody(req)
      } catch {
        res.writeHead(413, JSON_HEADERS)
        res.end(JSON.stringify({ error: 'payload too large' }))
        return
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(body)
      } catch {
        res.writeHead(400, JSON_HEADERS)
        res.end(JSON.stringify({ error: 'invalid JSON' }))
        return
      }
      const id = createHash('sha256').update(body).digest('hex').slice(0, 12)
      const report: StoredReport = { id, receivedAt: new Date().toISOString(), payload: parsed }
      await store.append(report)
      res.writeHead(201, JSON_HEADERS)
      res.end(JSON.stringify({ id }))
      return
    }

    if (req.method === 'GET') {
      const reports = await store.list()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(adminHtml(reports))
      return
    }

    res.writeHead(405, JSON_HEADERS)
    res.end(JSON.stringify({ error: 'method not allowed' }))
  }
}
