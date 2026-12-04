/** A stored report: the raw widget payload, stamped with an id + receipt time.
 *  The payload is UNTRUSTED data (DOM/nav capture); the admin view HTML-escapes it. */
export interface StoredReport {
  id: string
  receivedAt: string
  payload: unknown
}

export interface Store {
  append(report: StoredReport): Promise<void> | void
  list(): Promise<StoredReport[]>
  get(id: string): Promise<StoredReport | null>
}
