import { describe, expect, test } from 'vitest'
import {
  localDate,
  makeTask,
  minuteOfDay,
  PointsEngine,
  scheduleTask,
  StatisticsEngine,
  type Importance,
  type LocalDate,
  type Task,
  type TimeEntry,
} from './index'

function task(
  id: string,
  date: LocalDate,
  {
    duration = 60,
    importance = 'NORMAL',
    notDone = false,
  }: { duration?: number; importance?: Importance; notDone?: boolean } = {},
): Task {
  return scheduleTask(
    makeTask({ id, title: id, importance, notDone }),
    date,
    minuteOfDay(9, 0),
    duration,
  )
}

function entry(id: string, taskId: string, date: LocalDate, minutes: number): TimeEntry {
  return { id, taskId, minutes, date, source: 'TRACKING' }
}

describe('StatisticsTest', () => {
  const monday = localDate(2026, 11, 9)

  test('статистика показывает сумму баллов за день, неделю, месяц и год', () => {
    const t = task('t', monday, { importance: 'NORMAL' })
    const entries = [entry('e', 't', monday, 10)]

    expect(
      StatisticsEngine.forPeriod({ tasks: [t], entries, period: 'DAY', anchor: monday }).points,
    ).toBe(10)
    expect(
      StatisticsEngine.forPeriod({ tasks: [t], entries, period: 'WEEK', anchor: monday }).points,
    ).toBe(10)
    expect(
      StatisticsEngine.forPeriod({ tasks: [t], entries, period: 'MONTH', anchor: monday }).points,
    ).toBe(10)
    expect(
      StatisticsEngine.forPeriod({ tasks: [t], entries, period: 'YEAR', anchor: monday }).points,
    ).toBe(10)
  })

  test('статистика показывает плановое и фактическое время за день, неделю, месяц и год', () => {
    const dayTask = task('day', monday, { duration: 60 })
    const weekTask = task('week', localDate(2026, 11, 10), { duration: 120 })
    const monthTask = task('month', localDate(2026, 11, 20), { duration: 180 })
    const yearTask = task('year', localDate(2026, 1, 15), { duration: 240 })
    const tasks = [dayTask, weekTask, monthTask, yearTask]
    const entries = [
      entry('e1', 'day', monday, 30),
      entry('e2', 'week', localDate(2026, 11, 10), 60),
      entry('e3', 'month', localDate(2026, 11, 20), 90),
      entry('e4', 'year', localDate(2026, 1, 15), 120),
    ]

    const day = StatisticsEngine.forPeriod({ tasks, entries, period: 'DAY', anchor: monday })
    const week = StatisticsEngine.forPeriod({ tasks, entries, period: 'WEEK', anchor: monday })
    const month = StatisticsEngine.forPeriod({ tasks, entries, period: 'MONTH', anchor: monday })
    const year = StatisticsEngine.forPeriod({ tasks, entries, period: 'YEAR', anchor: monday })

    expect([day.plannedMinutes, day.actualMinutes]).toEqual([60, 30])
    expect([week.plannedMinutes, week.actualMinutes]).toEqual([180, 90])
    expect([month.plannedMinutes, month.actualMinutes]).toEqual([360, 180])
    expect([year.plannedMinutes, year.actualMinutes]).toEqual([600, 300])
  })

  test('в карточке задачи видны плановая длительность и фактически отработанное время', () => {
    const t = task('t', monday, { duration: 60 })
    const entries = [entry('e', 't', monday, 30)]

    expect(t.durationMinutes).toBe(60)
    expect(PointsEngine.actualMinutes(entries, 't')).toBe(30)
  })
})
