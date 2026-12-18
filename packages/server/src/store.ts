import { promises as fs } from 'node:fs'
import type { StoredReport, Store, Reply } from './types'

/** JSON-lines store. Dependency-free and durable: every accepted report is one
 *  line on disk. Mutations (triage, replies) rewrite the file atomically via a
 *  temp file + rename, so a crash never corrupts the store. All disk mutations
 *  are serialized through a write queue so concurrent read-modify-write cycles
 *  cannot clobber each other, and reads are served from an in-memory cache that
 *  is only re-parsed when the file changed on disk (size/mtime). */
export class JsonStore implements Store {
  constructor(private readonly file: string) {}

  /** Serializes mutations; the next op starts only after the previous settled. */
  private _queue: Promise<unknown> = Promise.resolve()
  /** Lazily-populated in-memory copy of the parsed file. */
  private _cache: StoredReport[] | null = null
  /** fs.Stat snapshot the cache was built from; a mismatch forces a re-parse. */
  private _stat: { mtimeMs: number; size: number } | null = null

  /** Run a disk mutation after the queued mutations settle. Never rejects the
   *  queue (a failed op is swallowed so the queue keeps draining). */
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this._queue.then(fn)
    this._queue = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }

  private async fileStat(): Promise<{ mtimeMs: number; size: number } | null> {
    try {
      const s = await fs.stat(this.file)
      return { mtimeMs: s.mtimeMs, size: s.size }
    } catch {
      return null
    }
  }

  private async parse(): Promise<StoredReport[]> {
    let reports: StoredReport[]
    try {
      const text = await fs.readFile(this.file, 'utf8')
      reports = text
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as StoredReport)
    } catch {
      reports = []
    }
    this._cache = reports
    this._stat = await this.fileStat()
    return reports
  }

  /** Read the full list. Reuses the cache unless the file changed on disk. */
  private async readAll(): Promise<StoredReport[]> {
    if (this._cache && this._stat) {
      const st = await this.fileStat()
      if (st && st.size === this._stat.size && st.mtimeMs === this._stat.mtimeMs) {
        return this._cache
      }
    }
    return this.parse()
  }

  private async writeAll(reports: StoredReport[]): Promise<void> {
    const tmp = `${this.file}.tmp`
    await fs.writeFile(tmp, reports.map((r) => JSON.stringify(r)).join('\n') + (reports.length ? '\n' : ''), 'utf8')
    await fs.rename(tmp, this.file)
    this._cache = reports
    this._stat = await this.fileStat()
  }

  async append(report: StoredReport): Promise<void> {
    return this.enqueue(async () => {
      await fs.appendFile(this.file, JSON.stringify(report) + '\n', 'utf8')
      // The next readAll() re-parses to pick up the appended line; keeping the
      // cache (but clearing its stat) avoids a torn view if another process
      // appended concurrently.
      this._stat = null
    })
  }

  async list(): Promise<StoredReport[]> {
    const reports = await this.readAll()
    return reports.slice()
  }

  async get(id: string): Promise<StoredReport | null> {
    const reports = await this.readAll()
    return reports.find((r) => r.id === id) ?? null
  }

  async update(id: string, patch: Partial<StoredReport>): Promise<boolean> {
    return this.enqueue(async () => {
      const reports = (await this.readAll()).slice()
      const idx = reports.findIndex((r) => r.id === id)
      if (idx === -1) return false
      reports[idx] = { ...reports[idx]!, ...patch, id: reports[idx]!.id }
      await this.writeAll(reports)
      return true
    })
  }

  async addReply(id: string, reply: Reply): Promise<boolean> {
    return this.enqueue(async () => {
      const reports = (await this.readAll()).slice()
      const idx = reports.findIndex((r) => r.id === id)
      if (idx === -1) return false
      reports[idx] = { ...reports[idx]!, replies: [...(reports[idx]!.replies ?? []), reply] }
      await this.writeAll(reports)
      return true
    })
  }
}