import { useEffect, useState } from 'react'
import { init, type WidgetConfig, type OverbugInstance } from '@overbug/widget'

/**
 * Mount the Overbug widget for the lifetime of the calling component.
 *
 * The widget is initialized once on mount (config is read at mount time) and
 * torn down on unmount. Pass a stable `config` object; changing it does not
 * reinitialize the widget (remount to pick up new options).
 *
 * Returns the live instance (or null before mount), which exposes `destroy()`
 * and `captureNow()` for imperative control.
 */
export function useOverbug(config: WidgetConfig): OverbugInstance | null {
  const [instance, setInstance] = useState<OverbugInstance | null>(null)

  useEffect(() => {
    const inst = init(config)
    setInstance(inst)
    return () => {
      inst.destroy()
      setInstance(null)
    }
    // Init once on mount; config is intentionally stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return instance
}
