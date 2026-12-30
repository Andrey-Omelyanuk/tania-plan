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

  test('динамика по неделе раскладывает план, факт и баллы по дням и сравнивает с прошлой неделей', () => {
    const todayTask = task('today', monday, { duration: 60 })
    const other = task('other', localDate(2026, 11, 10), { duration: 120 })
    const previous = task('prev', localDate(2026, 11, 2), { duration: 30 })
    const dynamic = StatisticsEngine.series({
      tasks: [todayTask, other, previous],
      entries: [entry('e1', 'today', monday, 45), entry('e2', 'other', localDate(2026, 11, 10), 60), entry('e3', 'prev', localDate(2026, 11, 2), 30)],
      period: 'WEEK',
      anchor: monday,
    })

    expect(dynamic.buckets).toHaveLength(7)
    expect(dynamic.buckets[0]).toMatchObject({
      date: monday,
      plannedMinutes: 60,
      actualMinutes: 45,
      points: 45,
      completedTasks: 0,
      totalTasks: 1,
    })
    expect(dynamic.buckets[1]).toMatchObject({ date: '2026-11-10', plannedMinutes: 120, actualMinutes: 60 })
    expect(dynamic.current).toMatchObject({ plannedMinutes: 180, actualMinutes: 105, points: 105 })
    expect(dynamic.previous).toMatchObject({ plannedMinutes: 30, actualMinutes: 30, points: 30 })
  })

  test('динамика по году показывает двенадцать месяцев', () => {
    const dynamic = StatisticsEngine.series({ tasks: [], entries: [], period: 'YEAR', anchor: monday })
    expect(dynamic.buckets).toHaveLength(12)
    expect(dynamic.buckets[0]!.date).toBe('2026-01-01')
    expect(dynamic.buckets[11]!.date).toBe('2026-12-01')
  })
})
