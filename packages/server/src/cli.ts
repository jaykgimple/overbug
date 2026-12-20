#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { createServer } from './server'
import { JsonStore } from './store'

const port = Number(process.env.OVERBUG_PORT ?? process.argv[2] ?? 8080)
const file = process.env.OVERBUG_DATA ?? process.argv[3] ?? './overbug-reports.jsonl'
const cors = process.env.OVERBUG_CORS ?? '*'
const token = process.env.OVERBUG_TOKEN || undefined
const adminToken = process.env.OVERBUG_ADMIN_TOKEN || undefined
const rateLimitRaw = process.env.OVERBUG_RATE_LIMIT ? Number(process.env.OVERBUG_RATE_LIMIT) : NaN
const rateLimitPerMinute = Number.isFinite(rateLimitRaw) ? rateLimitRaw : undefined
const widgetPath = process.env.OVERBUG_WIDGET || undefined
const webhookUrl = process.env.OVERBUG_WEBHOOK_URL || undefined

let widgetBundle: string | undefined
if (widgetPath) {
  try {
    widgetBundle = readFileSync(widgetPath, 'utf8')
  } catch {
    // eslint-disable-next-line no-console
    console.warn(`[overbug] could not read widget bundle at ${widgetPath}; /widget.js disabled`)
  }
}

const server = createServer(new JsonStore(file), { cors, token, adminToken, rateLimitPerMinute, widgetBundle, webhookUrl })
server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(
    `\n  Overbug is running\n\n` +
      `  Admin console   http://localhost:${port}/admin\n` +
      (widgetBundle ? `  Widget          http://localhost:${port}/widget.js\n` : '') +
      `  Data directory  ${file}\n\n` +
      `  Add this to your application:\n\n` +
      `    <script defer src="http://localhost:${port}/widget.js"></script>\n\n` +
      (adminToken ? '  [admin auth enabled]\n' : '  [admin console locked - set OVERBUG_ADMIN_TOKEN to enable admin routes]\n'),
  )
})