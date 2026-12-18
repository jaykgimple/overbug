import { describe, it, expect, vi } from 'vitest'
import { resolveConfig } from '../src/config'
import { assembleReport, submitReport, type FormState } from '../src/report'
import type { ReportPayload } from '../src/types'

const form = (): FormState => ({
  type: 'bug',
  severity: 'medium',
  title: null,
  message: 'test message',
  labels: [],
  email: null,
  attachments: [],
  screenshot: null,
  annotations: [],
  clientId: 'abc123',
})

describe('resolveConfig', () => {
  it('applies defaults over an empty config with a transport', () => {
    const c = resolveConfig({ onReport: () => {} })
    expect(c.position).toBe('bottom-right')
    expect(c.theme.name).toBe('rose')
    expect(c.theme.accent).toBe('#e11d48')
    expect(c.theme.accentContrast).toBe('#ffffff')
    expect(c.enableScreenshot).toBe(true)
    expect(c.form).toBe(true)
    expect(c.threads).toBe(true)
    expect(c.fullPage).toBe(false)
    expect(c.redact).toEqual([])
    expect(c.strings.reportBug).toBe('Report bug')
  })

  it('resolves token, fullPage, redact and string overrides', () => {
    const c = resolveConfig({ endpoint: '/x', token: 's3cret', fullPage: true, redact: ['.card'], strings: { reportBug: 'Signal a fault', whatWentWrong: 'What broke?' } })
    expect(c.token).toBe('s3cret')
    expect(c.fullPage).toBe(true)
    expect(c.redact).toEqual(['.card'])
    expect(c.strings.reportBug).toBe('Signal a fault')
    expect(c.strings.whatWentWrong).toBe('What broke?')
    expect(c.strings.labels).toBe('Labels (optional)')
  })

  it('resolves each named palette', () => {
    expect(resolveConfig({ endpoint: '/x', palette: 'ocean' }).theme.accent).toBe('#0369a1')
    expect(resolveConfig({ endpoint: '/x', palette: 'forest' }).theme.accentHover).toBe('#166534')
    expect(resolveConfig({ endpoint: '/x', palette: 'violet' }).theme.accentSoft).toBe('#ede9fe')
    // amber is the light accent: a near-black text sits on it for AA contrast
    expect(resolveConfig({ endpoint: '/x', palette: 'amber' }).theme.accentContrast).toBe('#1c1917')
  })

  it('falls back to rose on an unknown palette name', () => {
    expect(resolveConfig({ endpoint: '/x', palette: 'nope' as any }).theme.accent).toBe('#e11d48')
  })

  it('lets a custom color override the palette', () => {
    const c = resolveConfig({ endpoint: '/api/reports', palette: 'ocean', color: '#0000ff' })
    expect(c.theme.name).toBe('custom')
    expect(c.theme.accent).toBe('#0000ff')
    expect(c.endpoint).toBe('/api/reports')
  })

  it('throws without a transport', () => {
    expect(() => resolveConfig({})).toThrow(/endpoint.*onReport/)
  })

  it('falls back to the default accent on a non-color value (CSS breakout guard)', () => {
    expect(resolveConfig({ endpoint: '/x', color: 'red; position:absolute' }).theme.accent).toBe('#e11d48')
    expect(resolveConfig({ endpoint: '/x', color: '#123456' }).theme.accent).toBe('#123456')
  })
})

describe('assembleReport', () => {
  it('assembles a complete payload, screenshots disabled for determinism', async () => {
    document.body.innerHTML = '<main><button id="cta" aria-label="Pay now">Pay</button></main>'
    const cfg = resolveConfig({ endpoint: 'https://example.test', enableScreenshot: false })
    const payload = (await assembleReport({
      cfg,
      el: document.querySelector('button'),
      runtime: { console: [], errors: [], network: [], breadcrumbs: [], preInitErrors: [] },
      form: form(),
    })) as ReportPayload

    expect(payload.version).toBe('0.5.0')
    expect(payload.fingerprint?.tag).toBe('button')
    expect(payload.fingerprint?.id).toBe('cta')
    expect(payload.page.url).toBeTypeOf('string')
    expect(payload.snapshot).toContain('<button')
    expect(payload.screenshot).toBeNull()
    expect(Array.isArray(payload.network)).toBe(true)
    expect(payload.type).toBe('bug')
    expect(payload.message).toBe('test message')
    expect(payload.clientId).toBe('abc123')
  })

  it('returns a null fingerprint when no element is chosen', async () => {
    document.body.innerHTML = '<p>page content</p>'
    const cfg = resolveConfig({ endpoint: 'x', enableScreenshot: false })
    const payload = (await assembleReport({
      cfg,
      el: null,
      runtime: { console: [], errors: [], network: [], breadcrumbs: [], preInitErrors: [] },
      form: form(),
    })) as ReportPayload
    expect(payload.fingerprint).toBeNull()
  })

  it('strips scripts and inline handlers from the snapshot', async () => {
    document.body.innerHTML = '<div><script>bad()</script><button onclick="x()">b</button></div>'
    const cfg = resolveConfig({ endpoint: 'x', enableScreenshot: false })
    const payload = (await assembleReport({
      cfg,
      el: document.querySelector('button'),
      runtime: { console: [], errors: [], network: [], breadcrumbs: [], preInitErrors: [] },
      form: form(),
    })) as ReportPayload
    expect(payload.snapshot).not.toContain('<script')
    expect(payload.snapshot).not.toContain('onclick')
  })
})

describe('submitReport', () => {
  it('POSTs to ${endpoint}/api/reports and throws on non-2xx', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 404 }))
    vi.stubGlobal('fetch', fetchMock)
    const cfg = resolveConfig({ endpoint: 'https://example.test' })
    await expect(submitReport({} as ReportPayload, cfg)).rejects.toThrow('404')
    expect(fetchMock).toHaveBeenCalledWith('https://example.test/api/reports', expect.anything())
    vi.unstubAllGlobals()
  })
})