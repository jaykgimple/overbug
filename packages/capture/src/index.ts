/**
 * @overbug/capture
 *
 * Zero-dependency, framework-agnostic bug-report capture. Screenshot
 * (best-effort, zero-dep), console taps, network timing, page context, and a
 * serialized DOM snapshot. Everything returns data; nothing mutates the page.
 */

export { pageInfo, timezone, redactUrl, type PageInfo, type Viewport } from './context'
export { captureConsole, type ConsoleCapture, type ConsoleEntry, type ConsoleLevel } from './console'
export { captureNetwork, type NetworkCapture, type NetworkEntry } from './network'
export { domSnapshot, type SnapshotOptions } from './snapshot'
export { screenshotNode, screenshotPage, screenshotViewport, type ScreenshotOptions } from './screenshot'
