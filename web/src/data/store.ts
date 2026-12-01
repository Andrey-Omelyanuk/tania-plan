import { EMPTY_DATA, type PlannerData } from './plannerData'
import { deserialize, serialize } from './serialization'
import type { TextStorage } from './storage'

export class PlannerStore {
  constructor(private readonly storage: TextStorage) {}

  async load(): Promise<PlannerData> {
    const text = await this.storage.read()
    if (text === null) return EMPTY_DATA
    try {
      return deserialize(text)
    } catch {
      // Starting empty would overwrite the unreadable text on the next save; keep it aside first.
      await this.storage.quarantine(text)
      return EMPTY_DATA
    }
  }

  save(data: PlannerData): Promise<void> {
    return this.storage.write(serialize(data))
  }
}
