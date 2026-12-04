/**
 * @overbug/server
 *
 * Self-host receiver for Overbug reports. Zero runtime dependencies (Node
 * stdlib only). A framework-agnostic handler, a JSON-lines store, and a minimal
 * admin view. POST to accept reports, GET to browse them.
 */

export { createReportHandler, type HandlerOptions } from './handler'
export { createServer } from './server'
export { JsonStore } from './store'
export type { Store, StoredReport } from './types'
