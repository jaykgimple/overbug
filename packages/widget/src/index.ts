/**
 * @overbug/widget
 *
 * Zero-dependency floating pill that ties @overbug/core + capture + annotate
 * into a click-to-report bug widget. Two modes: `simple` (capture page, submit
 * now) and `qc` (select an element, annotate, submit). Injects into a Shadow
 * DOM so the host page's CSS can't break it.
 */

export { init, type OverbugInstance } from './widget'
export { resolveConfig, type ResolvedConfig } from './config'
export { assembleReport, submitReport, type BuildInput, type CollectedRuntime } from './report'
export type {
  WidgetConfig,
  WidgetMode,
  PillPosition,
  Identity,
  ReportPayload,
  CaptureSet,
} from './types'
