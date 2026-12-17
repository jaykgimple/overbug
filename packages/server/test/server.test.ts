import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createServer as nodeCreateServer } from 'node:http'
import type { Server } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createReportHandler, JsonStore } from '../src/index'

let server: Server
let base: string
let dir: string
let store: JsonStore

const report = (overrides: Record<string, unknown> = {}) => ({
  version: '0.2.0',
  meta: { userId: 'u1', email: 'a@b.c' },
  type: 'bug',
  severity: 'high',
  title: 'Checkout fails',
  message: 'The button does nothing',
  labels: [],
  email: null,
  attachments: [],
  clientId: 'c1',
  ...overrides,
})

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'overbug-'))
  store = new JsonStore(join(dir, 'reports.jsonl'))
  server = nodeCreateServer(createReportHandler(store))
  server.listen(0)
  await once(server, 'listening')
  base = `http://localhost:${(server.address() as { port: number }).port}`
})

afterAll(async () => {
  server.close()
  await rm(dir, { recursive: true, force: true })
})

describe('Overbug server', () => {
  it('accepts a POST report and returns an id', async () => {
    const res = await fetch(`${base}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report()),
    })
    expect(res.status).toBe(201)
    const body = (await res.json()) as { id: string }
    expect(body.id).toMatch(/^[0-9a-f]{12}$/)
  })

  it('dedupes by clientId (idempotent retry)', async () => {
    const first = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ clientId: 'dup1' })) })
    const a = (await first.json()) as { id: string }
    const second = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ clientId: 'dup1' })) })
    const b = (await second.json()) as { id: string }
    expect(a.id).toBe(b.id)
  })

  it('rejects invalid JSON with 400', async () => {
    const res = await fetch(`${base}/api/reports`, { method: 'POST', body: 'not json' })
    expect(res.status).toBe(400)
  })

  it('handles CORS preflight', async () => {
    const res = await fetch(base, { method: 'OPTIONS' })
    expect(res.status).toBe(204)
  })

  it('lists reports as JSON', async () => {
    const res = await fetch(`${base}/api/reports`)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { reports: unknown[] }
    expect(body.reports.length).toBeGreaterThan(0)
  })

  it('triages a report (PATCH status + comment)', async () => {
    const list = (await (await fetch(`${base}/api/reports`)).json()) as { reports: { id: string }[] }
    const id = list.reports[0]!.id
    const res = await fetch(`${base}/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'resolved', comment: 'fixed in v2' }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { report: { status: string; comment: string } }
    expect(body.report.status).toBe('resolved')
    expect(body.report.comment).toBe('fixed in v2')
  })

  it('adds a reply to a report', async () => {
    const list = (await (await fetch(`${base}/api/reports`)).json()) as { reports: { id: string }[] }
    const id = list.reports[0]!.id
    const res = await fetch(`${base}/api/reports/${id}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'thanks for the report' }),
    })
    expect(res.status).toBe(201)
  })

  it('returns threads + unread for a user', async () => {
    const res = await fetch(`${base}/api/mine?userId=u1`)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { threads: unknown[]; unread: number }
    expect(body.threads.length).toBeGreaterThan(0)
    expect(body.unread).toBeGreaterThan(0)
  })

  it('marks a user read', async () => {
    const res = await fetch(`${base}/api/mine/read?userId=u1`, { method: 'POST' })
    expect(res.status).toBe(200)
    const after = (await (await fetch(`${base}/api/mine?userId=u1`)).json()) as { unread: number }
    expect(after.unread).toBe(0)
  })

  it('serves the admin console (client-rendered shell, no report data in server HTML)', async () => {
    await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ title: '<script>alert(1)</script>', clientId: 'xss1' })) })
    const res = await fetch(`${base}/admin`)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('Overbug')
    expect(html).toContain('id="board"')
    // report data is fetched via JSON and rendered client-side with esc(); never in the server HTML
    expect(html).not.toContain('alert(1)')
  })

  it('stores durable JSON-lines via the store', async () => {
    const list = await store.list()
    expect(list.length).toBeGreaterThan(0)
    expect(list[0]!.id).toBeTruthy()
  })
})

describe('auth', () => {
  let srv: Server
  let base: string

  beforeAll(async () => {
    srv = nodeCreateServer(createReportHandler(new JsonStore(join(dir, 'auth.jsonl')), { token: 'sekrit' }))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('rejects POST without the token (401)', async () => {
    const res = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    expect(res.status).toBe(401)
  })

  it('accepts POST with the Bearer token', async () => {
    const res = await fetch(`${base}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sekrit' },
      body: JSON.stringify(report()),
    })
    expect(res.status).toBe(201)
  })
})

describe('rate limiting', () => {
  let srv: Server
  let base: string

  beforeAll(async () => {
    srv = nodeCreateServer(createReportHandler(new JsonStore(join(dir, 'rate.jsonl')), { rateLimitPerMinute: 1 }))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('allows the first POST then rate-limits the second (429)', async () => {
    const first = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ clientId: 'r1' })) })
    expect(first.status).toBe(201)
    const second = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ clientId: 'r2' })) })
    expect(second.status).toBe(429)
  })
})