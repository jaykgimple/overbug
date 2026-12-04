import { createServer as nodeCreateServer } from 'node:http'
import type { Server } from 'node:http'
import { createReportHandler, type HandlerOptions } from './handler'
import type { Store } from './types'

/** Boot a standalone HTTP server around the report handler. */
export function createServer(store: Store, opts: HandlerOptions = {}): Server {
  return nodeCreateServer(createReportHandler(store, opts))
}
