/** Where the planner document lives. The whole planner is one JSON text, as on Android. */
export interface TextStorage {
  read(): Promise<string | null>
  write(text: string): Promise<void>
  /** Keeps a copy of text that could not be parsed, so a bad file is never silently lost. */
  quarantine(text: string): Promise<void>
}

export class MemoryStorage implements TextStorage {
  text: string | null = null
  quarantined: string[] = []

  constructor(initial: string | null = null) {
    this.text = initial
  }

  async read(): Promise<string | null> {
    return this.text
  }

  async write(text: string): Promise<void> {
    this.text = text
  }

  async quarantine(text: string): Promise<void> {
    this.quarantined.push(text)
  }
}

const DB_NAME = 'tania-plan'
const STORE = 'documents'
const KEY = 'planner'

// IndexedDB rather than localStorage: localStorage caps out at a few megabytes, and years of
// tracking entries could get there.
export class IndexedDbStorage implements TextStorage {
  private db: Promise<IDBDatabase> | null = null

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      this.db = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1)
        request.onupgradeneeded = () => request.result.createObjectStore(STORE)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    }
    return this.db
  }

  async read(): Promise<string | null> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY)
      request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : null)
      request.onerror = () => reject(request.error)
    })
  }

  write(text: string): Promise<void> {
    return this.put(KEY, text)
  }

  quarantine(text: string): Promise<void> {
    return this.put(`corrupt-${Date.now()}`, text)
  }

  private async put(key: string, text: string): Promise<void> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(text, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  }
}

/**
 * Asks the browser not to evict the planner under storage pressure. Chrome grants this to
 * installed apps; without it, "clear space" heuristics could wipe the only copy of the data.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
