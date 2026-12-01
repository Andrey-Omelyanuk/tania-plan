import { describe, expect, test } from 'vitest'
import {
  CompletionEngine,
  localDate,
  makeTask,
  minuteOfDay,
  PointsEngine,
  scheduleTask,
  type CompletionOutcome,
  type TimeEntry,
} from './index'

function expectCompleted(
  outcome: CompletionOutcome,
): Extract<CompletionOutcome, { type: 'Completed' }> {
  expect(outcome.type).toBe('Completed')
  if (outcome.type !== 'Completed') throw new Error(`Ожидался Completed, получен ${outcome.type}`)
  return outcome
}

function single<T>(items: readonly T[]): T {
  expect(items).toHaveLength(1)
  return items[0]!
}

describe('CompletionTest', () => {
  const date = localDate(2026, 11, 9)

  test('если у задачи нет трекинга, при отметке «выполнено» приложение запрашивает затраченное время', () => {
    const task = scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60)

    const outcome = CompletionEngine.complete({
      taskId: 't',
      tasks: [task],
      entries: [],
      manualMinutes: null,
      today: date,
      entryId: 'e',
    })

    expect(outcome.type).toBe('NeedsManualTime')
  })

  test('без указания времени задача не отмечается выполненной', () => {
    const task = scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60)

    const outcome = CompletionEngine.complete({
      taskId: 't',
      tasks: [task],
      entries: [],
      manualMinutes: 0,
      today: date,
      entryId: 'e',
    })

    expect(outcome.type).toBe('Rejected')
  })

  test('введённое вручную время начисляет баллы так же, как время трекинга', () => {
    const task = scheduleTask(
      makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT' }),
      date,
      minuteOfDay(9, 0),
      60,
    )
    const outcome = CompletionEngine.complete({
      taskId: 't',
      tasks: [task],
      entries: [],
      manualMinutes: 30,
      today: date,
      entryId: 'manual',
    })
    const completed = expectCompleted(outcome)
    const manual = single(completed.entries)
    expect(manual.source).toBe('MANUAL')
    expect(PointsEngine.pointsFor(manual, task)).toBe(60)

    const tracked: TimeEntry = { id: 'tracked', taskId: 't', minutes: 30, date, source: 'TRACKING' }
    expect(PointsEngine.pointsFor(manual, task)).toBe(PointsEngine.pointsFor(tracked, task))
  })

  test('задача с трекингом отмечается выполненной без запроса времени', () => {
    const task = scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60)
    const tracked: TimeEntry = { id: 'tracked', taskId: 't', minutes: 10, date, source: 'TRACKING' }

    const outcome = CompletionEngine.complete({
      taskId: 't',
      tasks: [task],
      entries: [tracked],
      manualMinutes: null,
      today: date,
      entryId: 'unused',
    })

    const completed = expectCompleted(outcome)
    expect(single(completed.tasks).completed).toBe(true)
    expect(completed.entries).toHaveLength(1)
    expect(completed.entries.filter((e) => e.source === 'MANUAL')).toEqual([])
  })
})
