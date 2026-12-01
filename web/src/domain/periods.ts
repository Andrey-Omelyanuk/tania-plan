import { dateParts, isoDayOfWeek, localDate, plusDays, plusMonths, type LocalDate } from './dates'
import type { Horizon, Task } from './model'

export type PeriodType = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'

export interface DateRange {
  readonly start: LocalDate
  readonly endInclusive: LocalDate
}

export function inRange(range: DateRange, date: LocalDate | null): boolean {
  return date !== null && date >= range.start && date <= range.endInclusive
}

export function horizonToPeriodType(horizon: Horizon): PeriodType {
  return horizon
}

export const Periods = {
  range(period: PeriodType, anchor: LocalDate): DateRange {
    switch (period) {
      case 'DAY':
        return { start: anchor, endInclusive: anchor }
      case 'WEEK': {
        const monday = plusDays(anchor, -(isoDayOfWeek(anchor) - 1))
        return { start: monday, endInclusive: plusDays(monday, 6) }
      }
      case 'MONTH': {
        const { year, month } = dateParts(anchor)
        const start = localDate(year, month, 1)
        return { start, endInclusive: plusDays(plusMonths(start, 1), -1) }
      }
      case 'YEAR': {
        const { year } = dateParts(anchor)
        return { start: localDate(year, 1, 1), endInclusive: localDate(year, 12, 31) }
      }
    }
  },

  tasksForHorizon(tasks: readonly Task[], horizon: Horizon, anchor: LocalDate): Task[] {
    const range = Periods.range(horizonToPeriodType(horizon), anchor)
    return tasks.filter((task) => {
      if (task.horizon !== horizon) return false
      if (horizon === 'DAY') return inRange(range, task.dueDate) || inRange(range, task.scheduledDate)
      return inRange(range, task.dueDate)
    })
  },

  tasksScheduledOn(tasks: readonly Task[], date: LocalDate): Task[] {
    return tasks.filter(
      (t) => t.scheduledDate === date && t.startMinute !== null && t.durationMinutes > 0,
    )
  },

  tasksInPeriod(tasks: readonly Task[], period: PeriodType, anchor: LocalDate): Task[] {
    const range = Periods.range(period, anchor)
    return tasks.filter((t) => inRange(range, t.scheduledDate) || inRange(range, t.dueDate))
  },
}
