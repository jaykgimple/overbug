/** Triage lifecycle (shared with the apps). */
export type ReportStatus = 'open' | 'reviewed' | 'resolved'

export interface Reply {
  id: string
  body: string
  authorName: string
  createdAt: string
}

/** A stored report: the raw widget payload (UNTRUSTED DOM/nav capture) plus
 *  server-side triage state. The admin view HTML-escapes every payload field. */
export interface StoredReport {
  id: string
  receivedAt: string
  payload: unknown
  status: ReportStatus
  comment: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  resolvedAt: string | null
  lastUserViewedAt: string | null
  replies: Reply[]
}

export interface Store {
  append(report: StoredReport): Promise<void> | void
  list(): Promise<StoredReport[]>
  get(id: string): Promise<StoredReport | null>
  /** Merge a partial patch into a stored report. Returns false if not found. */
  update(id: string, patch: Partial<StoredReport>): Promise<boolean>
  /** Append a reply to a stored report. Returns false if not found. */
  addReply(id: string, reply: Reply): Promise<boolean>
}