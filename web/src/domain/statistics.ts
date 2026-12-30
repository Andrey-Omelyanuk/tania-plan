import { dateParts, localDate, plusDays, plusMonths, type LocalDate } from './dates'
import type { Task, TimeEntry } from './model'
import { Periods, inRange, type DateRange, type PeriodType } from './periods'
import { PointsEngine } from './points'
import { TaskTree } from './taskTree'

export interface PeriodStatistics {
  readonly points: number
  readonly plannedMinutes: number
  readonly actualMinutes: number
  readonly completedTasks: number
  readonly totalTasks: number
}

export interface StatisticsBucket extends PeriodStatistics {
  readonly date: LocalDate
  readonly endDate: LocalDate
}

export interface StatisticsDynamics {
  readonly buckets: StatisticsBucket[]
  readonly current: PeriodStatistics
  readonly previous: PeriodStatistics
}

function statisticsForRange(args: {
  tasks: readonly Task[]
  entries: readonly TimeEntry[]
  range: DateRange
}): PeriodStatistics {
  const { tasks, entries, range } = args
  const tree = new TaskTree(tasks)
  const byId = new Map(tasks.map((t) => [t.id, t]))

  const periodTasks = tasks.filter(
    (t) => inRange(range, t.scheduledDate) || inRange(range, t.dueDate),
  )
  const leaves = periodTasks.filter((t) => tree.childrenOf(t.id).length === 0)
  const planned = leaves.reduce((sum, t) => sum + t.durationMinutes, 0)

  const counted = entries.filter(
    (e) => inRange(range, e.date) && byId.get(e.taskId)?.notDone !== true,
  )
  const actual = counted.reduce((sum, e) => sum + e.minutes, 0)
  const points = counted.reduce((sum, e) => {
    const task = byId.get(e.taskId)
    return sum + (task ? PointsEngine.pointsFor(e, task) : 0)
  }, 0)

  return {
    points,
    plannedMinutes: planned,
    actualMinutes: actual,
    completedTasks: leaves.filter((t) => t.completed).length,
    totalTasks: leaves.length,
  }
}

function shiftAnchor(anchor: LocalDate, period: PeriodType, amount: number): LocalDate {
  switch (period) {
    case 'DAY':
      return plusDays(anchor, amount)
    case 'WEEK':
      return plusDays(anchor, amount * 7)
    case 'MONTH':
      return plusMonths(anchor, amount)
    case 'YEAR':
      return plusMonths(anchor, amount * 12)
  }
}

function bucketsFor(period: PeriodType, anchor: LocalDate): DateRange[] {
  if (period === 'YEAR') {
    const year = dateParts(anchor).year
    return Array.from({ length: 12 }, (_, index) => {
      const start = localDate(year, index + 1, 1)
      return { start, endInclusive: Periods.range('MONTH', start).endInclusive }
    })
  }
  const range = Periods.range(period, anchor)
  if (period === 'DAY') return [{ start: range.start, endInclusive: range.start }]
  const result: DateRange[] = []
  let cursor = range.start
  let guard = 0
  while (cursor <= range.endInclusive && guard < 40) {
    result.push({ start: cursor, endInclusive: cursor })
    cursor = plusDays(cursor, 1)
    guard += 1
  }
  return result
}

export const StatisticsEngine = {
  forPeriod(args: {
    tasks: readonly Task[]
    entries: readonly TimeEntry[]
    period: PeriodType
    anchor: LocalDate
  }): PeriodStatistics {
    return statisticsForRange({
      tasks: args.tasks,
      entries: args.entries,
      range: Periods.range(args.period, args.anchor),
    })
  },

  /** Daily buckets for day/week/month and monthly buckets for a year, plus previous-period totals. */
  series(args: {
    tasks: readonly Task[]
    entries: readonly TimeEntry[]
    period: PeriodType
    anchor: LocalDate
  }): StatisticsDynamics {
    const { tasks, entries, period, anchor } = args
    const buckets = bucketsFor(period, anchor).map((range) => ({
      ...statisticsForRange({ tasks, entries, range }),
      date: range.start,
      endDate: range.endInclusive,
    }))
    return {
      buckets,
      current: StatisticsEngine.forPeriod({ tasks, entries, period, anchor }),
      previous: StatisticsEngine.forPeriod({
        tasks,
        entries,
        period,
        anchor: shiftAnchor(anchor, period, -1),
      }),
    }
  },
}
