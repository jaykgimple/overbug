import { promises as fs } from 'node:fs'
import type { StoredReport, Store } from './types'

/** Append-only JSON-lines store. Dependency-free and durable: every accepted
 *  report is one line on disk, so a crash never loses more than the in-flight
 *  write. */
export class JsonStore implements Store {
  constructor(private readonly file: string) {}

  async append(report: StoredReport): Promise<void> {
    await fs.appendFile(this.file, JSON.stringify(report) + '\n', 'utf8')
  }

  async list(): Promise<StoredReport[]> {
    try {
      const text = await fs.readFile(this.file, 'utf8')
      return text
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as StoredReport)
    } catch {
      return []
    }
  }

  async get(id: string): Promise<StoredReport | null> {
    return (await this.list()).find((r) => r.id === id) ?? null
  }
}
