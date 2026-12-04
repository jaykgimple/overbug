#!/usr/bin/env node
import { createServer } from './server'
import { JsonStore } from './store'

const port = Number(process.env.PORT ?? process.argv[2] ?? 8080)
const file = process.env.OVERBUG_DATA ?? process.argv[3] ?? './overbug-reports.jsonl'
const cors = process.env.OVERBUG_CORS

const server = createServer(new JsonStore(file), { cors: cors ?? '*' })
server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[overbug] listening on http://0.0.0.0:${port} (storing to ${file})`)
})
