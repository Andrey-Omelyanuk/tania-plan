import { describe, expect, test } from 'vitest'
import {
  CompletionEngine,
  localDate,
  makeTask,
  minuteOfDay,
  RolloverEngine,
  scheduleTask,
  StatisticsEngine,
  type TimeEntry,
} from './index'

function single<T>(items: readonly T[]): T {
  expect(items).toHaveLength(1)
  return items[0]!
}

describe('RolloverTest', () => {
  const date = localDate(2026, 11, 9)
  const nextDate = localDate(2026, 11, 10)

  test('незавершённая задача дня переносится на следующий день с пометкой «перенесена»', () => {
    const task = scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60)

    const result = RolloverEngine.rollOver([task], date, nextDate)
    const moved = single(result.tasks)

    expect(moved.scheduledDate).toBe(nextDate)
    expect(moved.rolledOver).toBe(true)
    expect(result.movedTaskIds).toEqual(new Set(['t']))
  })

  test('перенесённую задачу можно отметить как «не выполнена»', () => {
    const task = scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60)
    const moved = RolloverEngine.rollOver([task], date, nextDate).tasks

    const marked = single(CompletionEngine.markNotDone('t', moved))

    expect(marked.notDone).toBe(true)
    expect(marked.completed).toBe(false)
  })

  test('отмеченная как «не выполнена» задача больше не переносится', () => {
    const task = scheduleTask(
      makeTask({ id: 't', title: 'Задача', notDone: true }),
      date,
      minuteOfDay(9, 0),
      60,
    )

    const result = RolloverEngine.rollOver([task], date, nextDate)

    expect(single(result.tasks).scheduledDate).toBe(date)
    expect(result.movedTaskIds.size).toBe(0)
  })

  test('выполнение перенесённой задачи начисляет баллы без штрафа', () => {
    const task = scheduleTask(
      makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT' }),
      date,
      minuteOfDay(9, 0),
      60,
    )
    const moved = single(RolloverEngine.rollOver([task], date, nextDate).tasks)
    const outcome = CompletionEngine.complete({
      taskId: 't',
      tasks: [moved],
      entries: [],
      manualMinutes: 30,
      today: nextDate,
      entryId: 'e',
    })
    if (outcome.type !== 'Completed') throw new Error(`Ожидался Completed, получен ${outcome.type}`)
    const completed = outcome

    const stats = StatisticsEngine.forPeriod({
      tasks: completed.tasks,
      entries: completed.entries,
      period: 'DAY',
      anchor: nextDate,
    })

    expect(stats.points).toBe(60)
  })

  test('отметка «не выполнена» баллов не начисляет', () => {
    const task = scheduleTask(
      makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT' }),
      date,
      minuteOfDay(9, 0),
      60,
    )
    const marked = CompletionEngine.markNotDone('t', [task])
    const entry: TimeEntry = { id: 'e', taskId: 't', minutes: 30, date, source: 'TRACKING' }

    const stats = StatisticsEngine.forPeriod({
      tasks: marked,
      entries: [entry],
      period: 'DAY',
      anchor: date,
    })

    expect(stats.points).toBe(0)
  })
})
