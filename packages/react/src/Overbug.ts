import { createElement } from 'react'
import { useOverbug } from './useOverbug'
import type { WidgetConfig, OverbugInstance } from '@overbug/widget'

export interface OverbugProps extends WidgetConfig {
  /** Imperative handle back to the live instance (optional). */
  instanceRef?: (instance: OverbugInstance | null) => void
}

/**
 * Zero-render wrapper: <Overbug endpoint="/api/report" identity={...} />.
 * Mounts the widget, passes the instance to `instanceRef` when available, and
 * cleans it up on unmount. Renders nothing to the tree.
 */
export function Overbug(props: OverbugProps): null {
  const { instanceRef, ...config } = props
  const instance = useOverbug(config)
  if (instanceRef) instanceRef(instance)
  return null
}
