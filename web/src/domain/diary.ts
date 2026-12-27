import { minDate, plusDays, type LocalDate } from './dates'

/** Basal metabolic rate used by the diary balance formula. */
export const DIARY_BASE = 1273

export interface DiaryEntry {
  readonly date: LocalDate
  readonly expenditure: number | null
  readonly intake: number | null
  readonly comment: string
}

export interface DiaryDay {
  readonly date: LocalDate
  readonly entry: DiaryEntry | null
}

export interface DiaryPeriod {
  readonly from: LocalDate
  readonly to: LocalDate
}

export const DiaryEngine = {
  /** Balance appears only when both intake and expenditure are filled. */
  balance(entry: DiaryEntry): number | null {
    if (entry.intake === null || entry.expenditure === null) return null
    return entry.intake - (DIARY_BASE + entry.expenditure)
  },

  sumBalance(entries: readonly DiaryEntry[]): number | null {
    let sum = 0
    let count = 0
    for (const entry of entries) {
      const value = DiaryEngine.balance(entry)
      if (value === null) continue
      sum += value
      count += 1
    }
    return count === 0 ? null : sum
  },

  /** No chosen dates means the rolling seven calendar days ending today. */
  resolvePeriod(today: LocalDate, from: LocalDate | null, to: LocalDate | null): DiaryPeriod {
    if (from === null || to === null) return { from: plusDays(today, -6), to: today }
    return { from, to }
  },

  periodBalance(
    entries: readonly DiaryEntry[],
    today: LocalDate,
    from: LocalDate | null,
    to: LocalDate | null,
  ): number | null {
    const period = DiaryEngine.resolvePeriod(today, from, to)
    return DiaryEngine.sumBalance(
      entries.filter((entry) => entry.date >= period.from && entry.date <= period.to),
    )
  },

  /** Rolling seven calendar days ending today. */
  weekBalance(entries: readonly DiaryEntry[], today: LocalDate): number | null {
    return DiaryEngine.periodBalance(entries, today, null, null)
  },

  /** Rows from today down to the earliest entry, but at least two days before today. */
  days(entries: readonly DiaryEntry[], today: LocalDate): DiaryDay[] {
    const byDate = new Map(entries.map((entry) => [entry.date, entry]))
    const earliest =
      minDate([
        ...entries.filter((entry) => entry.date <= today).map((entry) => entry.date),
        plusDays(today, -2),
        today,
      ]) ?? today
    const days: DiaryDay[] = []
    let cursor = today
    let guard = 0
    while (cursor >= earliest && guard < 3_660) {
      days.push({ date: cursor, entry: byDate.get(cursor) ?? null })
      cursor = plusDays(cursor, -1)
      guard += 1
    }
    return days
  },
}
