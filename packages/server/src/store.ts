import { promises as fs } from 'node:fs'
import type { StoredReport, Store, Reply } from './types'

/** JSON-lines store. Dependency-free and durable: every accepted report is one
 *  line on disk. Mutations (triage, replies) rewrite the file atomically via a
 *  temp file + rename, so a crash never corrupts the store. */
export class JsonStore implements Store {
  constructor(private readonly file: string) {}

  private async readAll(): Promise<StoredReport[]> {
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

  private async writeAll(reports: StoredReport[]): Promise<void> {
    const tmp = `${this.file}.tmp`
    await fs.writeFile(tmp, reports.map((r) => JSON.stringify(r)).join('\n') + (reports.length ? '\n' : ''), 'utf8')
    await fs.rename(tmp, this.file)
  }

  async append(report: StoredReport): Promise<void> {
    await fs.appendFile(this.file, JSON.stringify(report) + '\n', 'utf8')
  }

  async list(): Promise<StoredReport[]> {
    return this.readAll()
  }

  async get(id: string): Promise<StoredReport | null> {
    return (await this.readAll()).find((r) => r.id === id) ?? null
  }

  async update(id: string, patch: Partial<StoredReport>): Promise<boolean> {
    const reports = await this.readAll()
    const idx = reports.findIndex((r) => r.id === id)
    if (idx === -1) return false
    reports[idx] = { ...reports[idx]!, ...patch, id: reports[idx]!.id }
    await this.writeAll(reports)
    return true
  }

  async addReply(id: string, reply: Reply): Promise<boolean> {
    const reports = await this.readAll()
    const idx = reports.findIndex((r) => r.id === id)
    if (idx === -1) return false
    reports[idx] = { ...reports[idx]!, replies: [...(reports[idx]!.replies ?? []), reply] }
    await this.writeAll(reports)
    return true
  }
}