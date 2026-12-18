import type { UiStrings } from './types'

/** English defaults for every user-facing string. A host can override any subset
 *  via `WidgetConfig.strings` (shallow-merged). This is a small message catalog,
 *  not a full i18n framework: no pluralization, no locale detection, no date
 *  formatting. It just makes the hardcoded copy replaceable. */
export const DEFAULT_STRINGS: UiStrings = {
  reportBug: 'Report bug',
  sendFeedback: 'Send feedback',
  myFeedback: 'My feedback',
  newFeedback: 'New feedback',
  whatWentWrong: 'What went wrong?',
  describePlaceholder: 'Describe the issue or idea...',
  screenshot: 'Screenshot',
  fullPage: 'Full page',
  pickElement: 'Pick element',
  attach: 'Attach',
  addDetails: 'Add details (type, severity, title, labels)',
  hideDetails: 'Hide details',
  type: 'Type',
  severity: 'Severity',
  title: 'Title (optional)',
  labels: 'Labels (optional)',
  email: 'Your email (optional)',
  addLabelPlaceholder: 'Add a label, press Enter',
  send: 'Send feedback',
  sending: 'Sending…',
  feedbackReceived: 'Feedback received',
  followUpdates: 'You can follow updates and reply from My feedback.',
  viewReport: 'View report',
  sendAnother: 'Send another',
  noFeedback: 'No feedback yet. Replies from our team will appear here.',
  reply: 'Reply',
  replyPlaceholder: 'Reply to the team...',
  capture: 'Screenshot',
  crop: 'Crop',
  annotate: 'Annotate',
  done: 'Done',
}
