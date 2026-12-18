/**
 * @overbug/widget
 *
 * Zero-dependency floating feedback widget: a bug button that opens a full form
 * (type / severity / title / comment / labels / attachments / email) with screen
 * capture + annotation, an element picker, and a "My feedback" thread view.
 * Injects into a Shadow DOM so the host page's CSS can't break it.
 */

export { init, type OverbugInstance } from './widget'
export { VERSION as version } from './version'
export { resolveConfig, PALETTES, type ResolvedConfig, type ResolvedTheme } from './config'
export { assembleReport, submitReport, generateClientId, type BuildInput, type CollectedRuntime, type FormState } from './report'
export type {
  WidgetConfig,
  PillPosition,
  PaletteName,
  OverbugPalette,
  Identity,
  ReportPayload,
  CaptureSet,
  FeedbackType,
  Severity,
  Attachment,
  ReportStatus,
  Reply,
  Thread,
} from './types'