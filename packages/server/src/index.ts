/**
 * @overbug/server
 *
 * Self-host receiver for Overbug reports. Zero runtime dependencies (Node
 * stdlib only). A framework-agnostic handler, a JSON-lines store, and a
 * two-pane admin console. POST to accept reports, GET /admin to triage them.
 */

export { createReportHandler, type HandlerOptions } from './handler'
export { createServer } from './server'
export { JsonStore } from './store'
export { VERSION } from './version'
export type { Store, StoredReport, Reply, ReportStatus } from './types'