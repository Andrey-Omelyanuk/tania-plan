import { dateParts, daysBetween, isoDayOfWeek, plusDays, type LocalDate } from './dates'
import { makeTask, type Importance, type Task } from './model'

export type RepeatFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY'
export const REPEAT_FREQUENCIES: readonly RepeatFrequency[] = ['DAILY', 'WEEKLY', 'MONTHLY']

export interface ScheduleRule {
  readonly id: string
  readonly title: string
  readonly importance: Importance
  readonly startMinute: number | null
  readonly durationMinutes: number
  readonly frequency: RepeatFrequency
  /** 1 = every day/week/month, 2 = every other one, etc. */
  readonly interval: number
  /** ISO weekdays 1..7 for WEEKLY; empty means the weekday of the anchor date. */
  readonly weekdays: number[]
  /** Day of month 1..31 for MONTHLY. */
  readonly dayOfMonth: number | null
  readonly anchorDate: LocalDate
  readonly enabled: boolean
  /** Dates whose copies were already created, so looking at the same period does not duplicate them. */
  readonly generatedDates: LocalDate[]
  readonly createdAtMillis: number
}

export const RecurrenceEngine = {
  occursOn(rule: ScheduleRule, date: LocalDate): boolean {
    if (date < rule.anchorDate) return false
    const interval = Math.max(1, Math.trunc(rule.interval))
    switch (rule.frequency) {
      case 'DAILY':
        return daysBetween(rule.anchorDate, date) % interval === 0
      case 'WEEKLY': {
        const weekdays = rule.weekdays.length > 0 ? rule.weekdays : [isoDayOfWeek(rule.anchorDate)]
        if (!weekdays.includes(isoDayOfWeek(date))) return false
        const anchorMonday = plusDays(rule.anchorDate, -(isoDayOfWeek(rule.anchorDate) - 1))
        const dateMonday = plusDays(date, -(isoDayOfWeek(date) - 1))
        return (daysBetween(anchorMonday, dateMonday) / 7) % interval === 0
      }
      case 'MONTHLY': {
        if (rule.dayOfMonth === null) return false
        if (dateParts(date).day !== rule.dayOfMonth) return false
        const anchor = dateParts(rule.anchorDate)
        const target = dateParts(date)
        const months = (target.year - anchor.year) * 12 + (target.month - anchor.month)
        return months >= 0 && months % interval === 0
      }
    }
  },

  /** Creates copies for matching dates in [from, to] that do not have one yet. */
  generate(args: {
    schedules: readonly ScheduleRule[]
    from: LocalDate
    to: LocalDate
    idFactory: () => string
    nowMillis: number
  }): { schedules: ScheduleRule[]; tasks: Task[] } {
    const { schedules, from, to, idFactory, nowMillis } = args
    if (from > to) return { schedules: [...schedules], tasks: [] }
    const tasks: Task[] = []
    let changed = false

    const updated = schedules.map((rule) => {
      if (!rule.enabled) return rule
      const generated = new Set(rule.generatedDates)
      let ruleChanged = false
      const start = from > rule.anchorDate ? from : rule.anchorDate
      let date = start
      let guard = 0
      while (date <= to && guard < 3_660) {
        if (RecurrenceEngine.occursOn(rule, date) && !generated.has(date)) {
          generated.add(date)
          const timed = rule.startMinute !== null && rule.durationMinutes > 0
          tasks.push(
            makeTask({
              id: idFactory(),
              title: rule.title,
              importance: rule.importance,
              horizon: 'DAY',
              dueDate: date,
              scheduledDate: timed ? date : null,
              startMinute: timed ? rule.startMinute : null,
              durationMinutes: timed ? rule.durationMinutes : 0,
              createdAtMillis: nowMillis + tasks.length,
            }),
          )
          ruleChanged = true
          changed = true
        }
        date = plusDays(date, 1)
        guard += 1
      }
      return ruleChanged ? { ...rule, generatedDates: [...generated].sort() } : rule
    })

    return { schedules: changed ? updated : [...schedules], tasks }
  },
}
