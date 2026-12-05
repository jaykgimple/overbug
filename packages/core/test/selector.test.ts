import { describe, it, expect } from 'vitest'
import { isUtilityClass, stableClass } from '../src/selector'

describe('utility-class detection', () => {
  it('flags bare layout + utility tokens', () => {
    for (const c of ['flex', 'relative', 'items-center', 'group', 'sticky', 'grid']) {
      expect(isUtilityClass(c), c).toBe(true)
    }
  })

  it('flags prefixed utilities and variants', () => {
    for (const c of ['bg-white', 'text-lg', 'gap-2.5', 'max-w-6xl', 'p-4', 'hover:bg-red-500', 'md:flex']) {
      expect(isUtilityClass(c), c).toBe(true)
    }
  })

  it('keeps semantic class names', () => {
    for (const c of ['btn-primary', 'Card', 'nav-menu', 'checkout-pay', 'user__avatar', 'myComponent']) {
      expect(isUtilityClass(c), c).toBe(false)
    }
  })
})

describe('stableClass', () => {
  const el = (cls: string): Element => {
    const d = document.createElement('div')
    d.setAttribute('class', cls)
    return d
  }

  it('returns null when all classes are utility', () => {
    expect(stableClass(el('flex items-center gap-2.5 group'))).toBeNull()
  })

  it('returns the first semantic class, skipping utilities', () => {
    expect(stableClass(el('flex btn-primary items-center'))).toBe('btn-primary')
  })

  it('returns a lone semantic class', () => {
    expect(stableClass(el('nav-menu'))).toBe('nav-menu')
  })

  it('returns null when there is no class', () => {
    expect(stableClass(el(''))).toBeNull()
  })
})
