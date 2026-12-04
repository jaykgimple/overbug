import { describe, it, expect, beforeEach } from 'vitest'
import {
  resolveTarget,
  isInteractive,
  hasIdentity,
  cssPath,
  cssPathFallbacks,
  escapeCss,
  reactComponentName,
  fingerprint,
  elementLabel,
} from '../src/index'

beforeEach(() => {
  document.body.innerHTML = ''
})

function q(selector: string): Element {
  const el = document.querySelector(selector)
  if (!el) throw new Error(`missing ${selector}`)
  return el
}

describe('resolveTarget', () => {
  it('climbs from an inner label span to the interactive button', () => {
    document.body.innerHTML = '<button id="save" class="btn primary"><span>Save changes</span></button>'
    const span = q('span')
    expect(resolveTarget(span)).toBe(q('button#save'))
  })

  it('climbs to an identified ancestor when there is no interactive node', () => {
    document.body.innerHTML =
      '<div data-testid="card-1"><section><article><p>hello world</p></article></section></div>'
    const p = q('p')
    expect(resolveTarget(p)).toBe(q('[data-testid="card-1"]'))
  })

  it('returns the original node when it is already interactive', () => {
    document.body.innerHTML = '<a id="link" href="/x">go</a>'
    expect(resolveTarget(q('#link'))).toBe(q('#link'))
  })

  it('does not climb more than the configured depth', () => {
    document.body.innerHTML =
      '<div id="outer"><div><div><div><div><div><div><div><div><span id="deep">x</span></div></div></div></div></div></div></div></div></div>'
    const deep = q('#deep')
    // depth 1 means it can only check one level up; the span has no identity and
    // no interactivity, so with depth 1 it returns the span itself.
    expect(resolveTarget(deep, { depth: 1 })).toBe(deep)
  })
})

describe('isInteractive / hasIdentity', () => {
  it('recognises buttons, links, inputs, roles and tabindex', () => {
    document.body.innerHTML =
      '<div><button id="a">x</button><a id="b" href="#">x</a><input id="c" /><span id="d" role="button">x</span><span id="e" tabindex="0">x</span></div>'
    expect(isInteractive(q('#a'))).toBe(true)
    expect(isInteractive(q('#b'))).toBe(true)
    expect(isInteractive(q('#c'))).toBe(true)
    expect(isInteractive(q('#d'))).toBe(true)
    expect(isInteractive(q('#e'))).toBe(true)
  })

  it('flags skippable nodes', () => {
    document.body.innerHTML = '<button id="x" disabled>hi</button><div id="y" aria-hidden="true">x</div>'
    expect(isInteractive(q('#x'))).toBe(false)
    expect(isInteractive(q('#y'))).toBe(false)
  })

  it('detects identity via id and data-testid', () => {
    document.body.innerHTML = '<div id="has-id"></div><div data-testid="t1"></div><span>plain</span>'
    expect(hasIdentity(q('#has-id'))).toBe(true)
    expect(hasIdentity(q('[data-testid="t1"]'))).toBe(true)
    expect(hasIdentity(q('span'))).toBe(false)
  })
})

describe('cssPath', () => {
  it('short-circuits at a unique id', () => {
    document.body.innerHTML = '<div><section><button id="cta">Buy</button></section></div>'
    expect(cssPath(q('#cta'))).toBe('button#cta')
  })

  it('disambiguates siblings with nth-of-type', () => {
    document.body.innerHTML = '<ul><li>A</li><li>B</li><li>C</li></ul>'
    expect(cssPath(q('ul li:nth-child(3)'))).toContain(':nth-of-type(3)')
  })

  it('escapes special characters in ids', () => {
    document.body.innerHTML = '<div id="a:b.c">x</div>'
    expect(cssPath(q('#a\\:b\\.c'))).toBe('div#a\\:b\\.c')
  })
})

describe('cssPathFallbacks', () => {
  it('returns test-id, id, class and tag fallbacks', () => {
    document.body.innerHTML = '<button data-testid="pay" id="pay-btn" class="btn primary">Pay</button>'
    const fb = cssPathFallbacks(q('#pay-btn'))
    expect(fb).toContain('[data-testid="pay"]')
    expect(fb).toContain('#pay-btn')
    expect(fb).toContain('.btn.primary')
    expect(fb).toContain('button')
  })
})

describe('escapeCss', () => {
  it('leaves simple identifiers alone', () => {
    expect(escapeCss('button')).toBe('button')
  })
  it('escapes unsafe characters', () => {
    expect(escapeCss('a b')).toBe('a\\ b')
  })
})

describe('reactComponentName', () => {
  it('returns null when no fiber key is present', () => {
    document.body.innerHTML = '<button id="x">hi</button>'
    expect(reactComponentName(q('#x'))).toBeNull()
  })

  it('reads a function component name from a mocked fiber', () => {
    document.body.innerHTML = '<button id="x">hi</button>'
    const btn = q('#x') as unknown as Record<string, unknown>
    function SaveButton() {}
    btn['__reactFiber$abc123'] = { type: SaveButton, return: null }
    expect(reactComponentName(btn as unknown as Element)).toBe('SaveButton')
  })

  it('skips host elements and climbs to the owning component', () => {
    document.body.innerHTML = '<button id="x">hi</button>'
    const btn = q('#x') as unknown as Record<string, unknown>
    function FormRow() {}
    const hostFiber = { type: 'button', return: { type: FormRow, return: null } }
    btn['__reactFiber$abc123'] = hostFiber
    expect(reactComponentName(btn as unknown as Element)).toBe('FormRow')
  })
})

describe('fingerprint', () => {
  it('produces a full fingerprint for a button', () => {
    document.body.innerHTML =
      '<main><form><button id="submit" class="btn primary" type="submit" aria-label="Send" title="Submit the form">Send</button></form></main>'
    const f = fingerprint(q('button'))
    expect(f.tag).toBe('button')
    expect(f.id).toBe('submit')
    expect(f.className).toBe('btn primary')
    expect(f.ariaLabel).toBe('Send')
    expect(f.title).toBe('Submit the form')
    expect(f.inputType).toBe('submit')
    expect(f.selector).toBe('button#submit')
    expect(f.text).toBe('Send')
    expect(f.resolved).toBe(false)
  })

  it('resolves a tap on a nested child and marks resolved=true', () => {
    document.body.innerHTML = '<button id="go" class="cta"><svg></svg><span>Go now</span></button>'
    const f = fingerprint(q('span'))
    expect(f.tag).toBe('button')
    expect(f.id).toBe('go')
    expect(f.resolved).toBe(true)
  })

  it('produces a useful label', () => {
    document.body.innerHTML = '<button id="pay" aria-label="Pay now">Pay</button>'
    const f = fingerprint(q('#pay'))
    expect(elementLabel(f)).toContain('Pay now')
  })
})
