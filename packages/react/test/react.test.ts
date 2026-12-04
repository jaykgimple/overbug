import { renderHook } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => {
  const destroy = vi.fn()
  return { destroy }
})

vi.mock('@overbug/widget', () => ({
  init: vi.fn((_config: unknown) => ({ destroy: mocks.destroy, config: {} })),
}))

// eslint-disable-next-line import/first
import { init } from '@overbug/widget'
// eslint-disable-next-line import/first
import { useOverbug } from '../src/index'

describe('useOverbug', () => {
  beforeEach(() => {
    vi.mocked(init).mockClear()
    mocks.destroy.mockClear()
  })

  it('initializes the widget on mount', () => {
    const { result } = renderHook(() => useOverbug({ endpoint: '/api/reports' }))
    expect(init).toHaveBeenCalledTimes(1)
    expect(result.current).not.toBeNull()
  })

  it('destroys the widget on unmount', () => {
    const { unmount } = renderHook(() => useOverbug({ endpoint: '/api/reports' }))
    unmount()
    expect(mocks.destroy).toHaveBeenCalledTimes(1)
  })

  it('passes the config through to init', () => {
    const config = { endpoint: '/x', mode: 'simple' as const }
    renderHook(() => useOverbug(config))
    expect(init).toHaveBeenCalledWith(config)
  })
})
