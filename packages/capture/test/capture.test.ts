import { describe, it, expect, beforeEach } from 'vitest'
import {
  pageInfo,
  timezone,
  captureConsole,
  captureNetwork,
  domSnapshot,
  screenshotNode,
} from '../src/index'

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('pageInfo', () => {
  it('returns string metadata without throwing', () => {
    const info = pageInfo()
    expect(typeof info.url).toBe('string')
    expect(typeof info.referrer).toBe('string')
    expect(typeof info.userAgent).toBe('string')
    expect(typeof info.lang).toBe('string')
    expect(typeof info.timestamp).toBe('string')
    expect(info.viewport.dpr).toBeGreaterThanOrEqual(1)
    expect(timezone()).toBeTypeOf('string')
  })

  it('stamps an ISO timestamp', () => {
    const t = new Date(pageInfo().timestamp).getTime()
    expect(Number.isNaN(t)).toBe(false)
  })
})

describe('captureConsole', () => {
  it('records log/warn/error entries in order', () => {
    const cap = captureConsole()
    console.log('hello')
    console.warn('careful')
    console.error('boom')
    expect(cap.entries.map((e) => e.level)).toEqual(['log', 'warn', 'error'])
    expect(cap.errors.length).toBe(2)
    expect(cap.entries[0]!.args[0]).toBe('hello')
    cap.stop()
  })

  it('stops recording after stop() and restores console', () => {
    const cap = captureConsole()
    console.log('before')
    cap.stop()
    console.log('after')
    expect(cap.entries.map((e) => e.args[0])).toEqual(['before'])
  })

  it('caps the ring buffer at the configured limit', () => {
    const cap = captureConsole({ limit: 3 })
    for (let i = 0; i < 10; i++) console.log(i)
    expect(cap.entries.length).toBe(3)
    expect(cap.entries[0]!.args[0]).toBe(7)
    cap.stop()
  })
})

describe('captureNetwork', () => {
  it('returns an entries array and a working stop()', () => {
    const cap = captureNetwork()
    expect(Array.isArray(cap.entries)).toBe(true)
    expect(() => cap.stop()).not.toThrow()
  })
})

describe('domSnapshot', () => {
  it('serializes an element to HTML', () => {
    document.body.innerHTML = '<div id="r"><p>hello</p><ul><li>a</li><li>b</li></ul></div>'
    const snap = domSnapshot(document.body.firstElementChild as Element)
    expect(snap).toContain('hello')
    expect(snap).toContain('<ul>')
  })

  it('strips scripts and inline handlers when asked', () => {
    document.body.innerHTML =
      '<div id="r" onclick="bad()"><script>evil()</script><button onclick="x()">ok</button></div>'
    const snap = domSnapshot(document.body.firstElementChild as Element, {
      stripScripts: true,
      stripEventHandlers: true,
    })
    expect(snap).not.toContain('<script')
    expect(snap).not.toContain('onclick')
    expect(snap).toContain('ok')
  })

  it('truncates to maxLength', () => {
    document.body.innerHTML = '<div id="r">' + 'x'.repeat(1000) + '</div>'
    const snap = domSnapshot(document.body.firstElementChild as Element, { maxLength: 50 })
    expect(snap.length).toBeLessThanOrEqual(50)
  })
})

describe('screenshotNode', () => {
  it('resolves to a string or null without throwing (browser-verified for pixels)', async () => {
    document.body.innerHTML = '<div style="color:red">capture me</div>'
    const out = await screenshotNode(document.body.firstElementChild as Element)
    expect(out === null || typeof out === 'string').toBe(true)
  })
})
