import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { createServer as nodeCreateServer } from 'node:http'
import type { Server } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createReportHandler, JsonStore, type StoredReport } from '../src/index'

let server: Server
let base: string
let dir: string
let store: JsonStore

const ADMIN_TOKEN = 'admin-secret'
const ADMIN_HEADERS = { 'x-overbug-admin-token': ADMIN_TOKEN }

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
  server = nodeCreateServer(createReportHandler(store, { adminToken: ADMIN_TOKEN }))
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

  it('rejects unauthenticated admin list (401, fail-closed)', async () => {
    const res = await fetch(`${base}/api/reports`)
    expect(res.status).toBe(401)
  })

  it('lists reports as JSON (admin)', async () => {
    const res = await fetch(`${base}/api/reports`, { headers: ADMIN_HEADERS })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { reports: unknown[] }
    expect(body.reports.length).toBeGreaterThan(0)
  })

  it('triages a report (PATCH status + comment)', async () => {
    const list = (await (await fetch(`${base}/api/reports`, { headers: ADMIN_HEADERS })).json()) as { reports: { id: string }[] }
    const id = list.reports[0]!.id
    const res = await fetch(`${base}/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
      body: JSON.stringify({ status: 'resolved', comment: 'fixed in v2' }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { report: { status: string; comment: string; reviewedBy: string } }
    expect(body.report.status).toBe('resolved')
    expect(body.report.comment).toBe('fixed in v2')
  })

  it('adds a reply to a report (admin)', async () => {
    const list = (await (await fetch(`${base}/api/reports`, { headers: ADMIN_HEADERS })).json()) as { reports: { id: string }[] }
    const id = list.reports[0]!.id
    const res = await fetch(`${base}/api/reports/${id}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...ADMIN_HEADERS },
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

  it('rejects the admin console without a token (401)', async () => {
    expect((await fetch(`${base}/admin`)).status).toBe(401)
  })

  it('serves the admin console to an authorized client (shell, no report data in server HTML)', async () => {
    await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ title: '<script>alert(1)</script>', clientId: 'xss1' })) })
    const res = await fetch(`${base}/admin`, { headers: ADMIN_HEADERS })
    expect(res.status).toBe(200)
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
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

describe('store write queue', () => {
  let qdir: string
  let qstore: JsonStore
  beforeAll(async () => {
    qdir = await mkdtemp(join(tmpdir(), 'overbug-queue-'))
    qstore = new JsonStore(join(qdir, 'q.jsonl'))
  })
  afterAll(async () => { await rm(qdir, { recursive: true, force: true }) })

  const stored = (id: string): StoredReport => ({
    id,
    receivedAt: new Date().toISOString(),
    payload: { message: 'msg', meta: { userId: 'u1' } },
    status: 'open',
    comment: null,
    reviewedBy: null,
    reviewedAt: null,
    resolvedAt: null,
    lastUserViewedAt: null,
    replies: [],
  })

  it('serializes concurrent addReply so no reply is dropped', async () => {
    await qstore.append(stored('q1'))
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        qstore.addReply('q1', { id: `r${i}`, body: `reply ${i}`, authorName: 'Support', createdAt: new Date().toISOString() }),
      ),
    )
    const got = await qstore.get('q1')
    expect(got?.replies.length).toBe(25)
  })

  it('serializes concurrent update without corrupting the store', async () => {
    await qstore.append(stored('q2'))
    await Promise.all([
      qstore.update('q2', { status: 'reviewed' }),
      qstore.update('q2', { comment: 'a' }),
      qstore.update('q2', { status: 'resolved' }),
    ])
    const got = await qstore.get('q2')
    expect(got?.status).toBe('resolved')
    expect(got?.comment).toBe('a')
  })
})

describe('mine auth gating', () => {
  let srv: Server
  let base: string

  beforeAll(async () => {
    srv = nodeCreateServer(createReportHandler(new JsonStore(join(dir, 'mine.jsonl')), { token: 'sekrit' }))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('rejects /api/mine without the token (401)', async () => {
    expect((await fetch(`${base}/api/mine?userId=u1`)).status).toBe(401)
  })

  it('rejects /api/mine/read without the token (401)', async () => {
    expect((await fetch(`${base}/api/mine/read?userId=u1`, { method: 'POST' })).status).toBe(401)
  })

  it('allows /api/mine with the token header', async () => {
    const res = await fetch(`${base}/api/mine?userId=u1`, { headers: { 'x-overbug-token': 'sekrit' } })
    expect(res.status).toBe(200)
  })

  it('allows /api/mine/read with the token header', async () => {
    const res = await fetch(`${base}/api/mine/read?userId=u1`, { method: 'POST', headers: { 'x-overbug-token': 'sekrit' } })
    expect(res.status).toBe(200)
  })
})

describe('mine open when token unset', () => {
  let srv: Server
  let base: string

  beforeAll(async () => {
    srv = nodeCreateServer(createReportHandler(new JsonStore(join(dir, 'mine-open.jsonl'))))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('keeps /api/mine open when no token is configured', async () => {
    const res = await fetch(`${base}/api/mine?userId=u1`)
    expect(res.status).toBe(200)
  })
})

describe('reporter reply', () => {
  let srv: Server
  let base: string
  let store: JsonStore
  let reportId: string

  beforeAll(async () => {
    store = new JsonStore(join(dir, 'reply.jsonl'))
    srv = nodeCreateServer(createReportHandler(store, { adminToken: 'admin-secret' }))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
    const res = await fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report({ clientId: 'rp1' })) })
    reportId = ((await res.json()) as { id: string }).id
  })
  afterAll(() => srv.close())

  const reply = (body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${base}/api/reports/${reportId}/replies`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })

  it('lets an admin reply (authorName Support)', async () => {
    const res = await reply({ body: 'thanks for the report' }, { 'x-overbug-admin-token': 'admin-secret' })
    expect(res.status).toBe(201)
    const d = (await res.json()) as { reply: { authorName: string } }
    expect(d.reply.authorName).toBe('Support')
  })

  it('lets the matching reporter reply (authorName Reporter)', async () => {
    const res = await reply({ body: 'here is more info', userId: 'u1' })
    expect(res.status).toBe(201)
    const d = (await res.json()) as { reply: { authorName: string } }
    expect(d.reply.authorName).toBe('Reporter')
  })

  it('ignores a reporter-supplied authorName (server derives it)', async () => {
    const res = await reply({ body: 'still me', userId: 'u1', authorName: 'Alice' })
    expect(res.status).toBe(201)
    const d = (await res.json()) as { reply: { authorName: string } }
    expect(d.reply.authorName).toBe('Reporter')
  })

  it('rejects a non-matching userId (401)', async () => {
    expect((await reply({ body: 'impersonating', userId: 'evil' })).status).toBe(401)
  })

  it('rejects a reply with no userId and no admin auth (401)', async () => {
    expect((await reply({ body: 'no identity' })).status).toBe(401)
  })

  it('rejects an empty reply body (400)', async () => {
    const res = await reply({ body: '   ', userId: 'u1' })
    expect(res.status).toBe(400)
  })
})

describe('duplicate/regression grouping', () => {
  let srv: Server
  let base: string
  let r1: string

  beforeAll(async () => {
    srv = nodeCreateServer(createReportHandler(new JsonStore(join(dir, 'group.jsonl')), { adminToken: ADMIN_TOKEN }))
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
    const post = (o: Record<string, unknown>) =>
      fetch(`${base}/api/reports`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report(o)) })
    r1 = ((await (await post({ clientId: 'gp1', fingerprint: { selector: '#buy' } })).json()) as { id: string }).id
    await post({ clientId: 'gp2', fingerprint: { selector: '#buy' } })
    await post({ clientId: 'gp3', fingerprint: { selector: '#buy' }, message: 'a totally different message' })
  })
  afterAll(() => srv.close())

  it('returns a related list of same-signature reports (oldest first)', async () => {
    const res = await fetch(`${base}/api/reports/${r1}`, { headers: ADMIN_HEADERS })
    expect(res.status).toBe(200)
    const d = (await res.json()) as { related: { id: string; receivedAt: string; status: string }[]; relatedCount: number }
    expect(d.relatedCount).toBe(1)
    expect(d.related).toHaveLength(1)
    expect(d.related[0]!.id).toMatch(/^[0-9a-f]{12}$/)
    expect(d.related[0]!.status).toBe('open')
    expect(typeof d.related[0]!.receivedAt).toBe('string')
  })
})