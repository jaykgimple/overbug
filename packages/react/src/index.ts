/**
 * @overbug/react
 *
 * Thin React adapter for Overbug: a `useOverbug` hook and a zero-render
 * `<Overbug>` component that mount and tear down the widget for you.
 */

export { useOverbug } from './useOverbug'
export { Overbug, type OverbugProps } from './Overbug'
export type { WidgetConfig, OverbugInstance, ReportPayload, Identity } from '@overbug/widget'
