/**
 * @overbug/widget
 *
 * Zero-dependency floating feedback widget: a bug button that opens a full form
 * (type / severity / title / comment / labels / attachments / email) with screen
 * capture + annotation, an element picker, and a "My feedback" thread view.
 * Injects into a Shadow DOM so the host page's CSS can't break it.
 */

export { init, type OverbugInstance } from './widget'
export { resolveConfig, type ResolvedConfig } from './config'
export { assembleReport, submitReport, generateClientId, type BuildInput, type CollectedRuntime, type FormState } from './report'
export type {
  WidgetConfig,
  WidgetMode,
  PillPosition,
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