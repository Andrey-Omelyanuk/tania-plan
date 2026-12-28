import { describe, expect, test } from 'vitest'
import { RecurrenceEngine, localDate, minuteOfDay, type LocalDate, type ScheduleRule } from './index'

const anchor = localDate(2026, 11, 9) // Monday

function rule(overrides: Partial<ScheduleRule> = {}): ScheduleRule {
  return {
    id: 'r',
    title: 'Зарядка',
    importance: 'NORMAL',
    startMinute: null,
    durationMinutes: 0,
    frequency: 'DAILY',
    interval: 1,
    weekdays: [],
    dayOfMonth: null,
    anchorDate: anchor,
    enabled: true,
    generatedDates: [],
    createdAtMillis: 1,
    ...overrides,
  }
}

function generate(schedules: ScheduleRule[], from: LocalDate = anchor, to: LocalDate = anchor) {
  let id = 0
  return RecurrenceEngine.generate({
    schedules,
    from,
    to,
    idFactory: () => `t-${++id}`,
    nowMillis: 1000,
  })
}

describe('RecurrenceEngine', () => {
  test('ежедневное расписание срабатывает каждый день', () => {
    const daily = rule()
    expect(RecurrenceEngine.occursOn(daily, anchor)).toBe(true)
    expect(RecurrenceEngine.occursOn(daily, localDate(2026, 11, 10))).toBe(true)
    expect(RecurrenceEngine.occursOn(daily, localDate(2026, 11, 8))).toBe(false)
  })

  test('интервал расписания пропускает дни, недели или месяцы', () => {
    expect(RecurrenceEngine.occursOn(rule({ interval: 2 }), localDate(2026, 11, 11))).toBe(true)
    expect(RecurrenceEngine.occursOn(rule({ interval: 2 }), localDate(2026, 11, 10))).toBe(false)

    const weekly = rule({ frequency: 'WEEKLY', interval: 2, weekdays: [1] })
    expect(RecurrenceEngine.occursOn(weekly, localDate(2026, 11, 16))).toBe(false)
    expect(RecurrenceEngine.occursOn(weekly, localDate(2026, 11, 23))).toBe(true)

    const monthly = rule({ frequency: 'MONTHLY', interval: 2, dayOfMonth: 7 })
    expect(RecurrenceEngine.occursOn(monthly, localDate(2026, 12, 7))).toBe(false)
    expect(RecurrenceEngine.occursOn(monthly, localDate(2027, 1, 7))).toBe(true)
  })

  test('еженедельное расписание срабатывает в выбранные дни недели', () => {
    const weekly = rule({ frequency: 'WEEKLY', weekdays: [1, 3] })
    expect(RecurrenceEngine.occursOn(weekly, localDate(2026, 11, 9))).toBe(true)
    expect(RecurrenceEngine.occursOn(weekly, localDate(2026, 11, 10))).toBe(false)
    expect(RecurrenceEngine.occursOn(weekly, localDate(2026, 11, 11))).toBe(true)
  })

  test('еженедельное расписание создаёт задачи в последующих неделях', () => {
    const weekly = rule({ frequency: 'WEEKLY', weekdays: [1] })
    const result = generate([weekly], localDate(2026, 11, 16), localDate(2026, 11, 30))

    expect(result.tasks.map((task) => task.dueDate)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30'])
    expect(result.schedules[0]!.generatedDates).toEqual(['2026-11-16', '2026-11-23', '2026-11-30'])
    expect(generate(result.schedules, localDate(2026, 11, 16), localDate(2026, 11, 30)).tasks).toEqual([])
  })

  test('ежемесячное расписание срабатывает в выбранный день месяца', () => {
    const monthly = rule({ frequency: 'MONTHLY', dayOfMonth: 7 })
    expect(RecurrenceEngine.occursOn(monthly, localDate(2026, 12, 7))).toBe(true)
    expect(RecurrenceEngine.occursOn(monthly, localDate(2026, 12, 8))).toBe(false)
  })

  test('выключенное расписание не создаёт задачи', () => {
    const result = generate([rule({ enabled: false })])
    expect(result.tasks).toEqual([])
  })

  test('расписание создаёт задачу на сегодня один раз', () => {
    const first = generate([rule()])
    expect(first.tasks).toHaveLength(1)
    expect(first.tasks[0]).toMatchObject({
      title: 'Зарядка',
      horizon: 'DAY',
      dueDate: anchor,
      scheduledDate: null,
      durationMinutes: 0,
    })
    expect(first.schedules[0]!.generatedDates).toEqual([anchor])

    const second = generate(first.schedules)
    expect(second.tasks).toEqual([])
  })

  test('повторяющаяся задача ставится на время, если оно задано', () => {
    const result = generate([rule({ startMinute: minuteOfDay(7, 30), durationMinutes: 20 })])
    expect(result.tasks[0]).toMatchObject({
      dueDate: anchor,
      scheduledDate: anchor,
      startMinute: minuteOfDay(7, 30),
      durationMinutes: 20,
    })
  })
})
