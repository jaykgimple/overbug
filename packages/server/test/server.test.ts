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
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: '0.1.0', fingerprint: { tag: 'button' } }),
    })
    expect(res.status).toBe(201)
    const body = (await res.json()) as { id: string }
    expect(body.id).toMatch(/^[0-9a-f]{12}$/)
  })

  it('rejects invalid JSON with 400', async () => {
    const res = await fetch(base, { method: 'POST', body: 'not json' })
    expect(res.status).toBe(400)
  })

  it('handles CORS preflight', async () => {
    const res = await fetch(base, { method: 'OPTIONS' })
    expect(res.status).toBe(204)
  })

  it('persists and lists reports on GET (HTML-escaped)', async () => {
    await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '<script>alert(1)</script>' }),
    })
    const res = await fetch(base)
    expect(res.status).toBe(200)
    const html = await res.text()
    expect(html).toContain('&lt;script&gt;')
    expect(html).not.toContain('<script>alert(1)</script>')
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
    srv = nodeCreateServer(
      createReportHandler(new JsonStore(join(dir, 'auth.jsonl')), { token: 'sekrit' }),
    )
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('rejects POST without the token (401)', async () => {
    const res = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    expect(res.status).toBe(401)
  })

  it('accepts POST with the Bearer token', async () => {
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sekrit' },
      body: '{"a":1}',
    })
    expect(res.status).toBe(201)
  })
})

describe('rate limiting', () => {
  let srv: Server
  let base: string

  beforeAll(async () => {
    srv = nodeCreateServer(
      createReportHandler(new JsonStore(join(dir, 'rate.jsonl')), { rateLimitPerMinute: 1 }),
    )
    srv.listen(0)
    await once(srv, 'listening')
    base = `http://localhost:${(srv.address() as { port: number }).port}`
  })
  afterAll(() => srv.close())

  it('allows the first POST then rate-limits the second (429)', async () => {
    const first = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    expect(first.status).toBe(201)
    const second = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    expect(second.status).toBe(429)
  })
})
