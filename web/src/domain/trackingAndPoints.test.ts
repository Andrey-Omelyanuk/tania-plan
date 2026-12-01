import { describe, expect, test } from 'vitest'
import {
  dateParts,
  isActive,
  localDate,
  makeTask,
  minuteOfDay,
  PointsEngine,
  scheduleTask,
  StatisticsEngine,
  TrackingEngine,
  type TimeZone,
  type TrackingSession,
} from './index'

describe('TrackingAndPointsTest', () => {
  const date = localDate(2026, 11, 9)
  const zone: TimeZone = 'UTC'

  // The zone is UTC, so the local date-time maps to epoch millis directly.
  function at(hour: number, minute: number, second = 0): number {
    const { year, month, day } = dateParts(date)
    return Date.UTC(year, month - 1, day, hour, minute, second)
  }

  test('трекинг запускается из карточки задачи', () => {
    const sessions = TrackingEngine.start({
      sessions: [],
      taskId: 'task',
      nowMillis: at(9, 0),
      id: 'session',
    })

    expect(sessions).toHaveLength(1)
    expect(sessions[0]!.taskId).toBe('task')
    expect(isActive(sessions[0]!)).toBe(true)
  })

  test('несколько задач можно трекать одновременно', () => {
    const first = TrackingEngine.start({ sessions: [], taskId: 'a', nowMillis: at(9, 0), id: 's1' })
    const second = TrackingEngine.start({ sessions: first, taskId: 'b', nowMillis: at(9, 1), id: 's2' })

    expect(second.filter(isActive)).toHaveLength(2)
    expect(new Set(second.map((s) => s.taskId))).toEqual(new Set(['a', 'b']))
  })

  test('во время трекинга видно прошедшее время', () => {
    const session: TrackingSession = {
      id: 's',
      taskId: 'task',
      startedAtMillis: at(9, 0),
      endedAtMillis: null,
    }

    expect(TrackingEngine.elapsedMinutes(session, at(9, 12, 34))).toBe(12)
  })

  test('после планового конца трекинг продолжается и показывает переработку', () => {
    const task = scheduleTask(makeTask({ id: 'task', title: 'Задача' }), date, minuteOfDay(9, 0), 60)
    const session: TrackingSession = {
      id: 's',
      taskId: 'task',
      startedAtMillis: at(9, 0),
      endedAtMillis: null,
    }

    expect(TrackingEngine.overtimeMinutes(session, task, at(10, 15), zone)).toBe(15)
    expect(TrackingEngine.elapsedMinutes(session, at(10, 15))).toBe(75)
  })

  test('баллы за задачу равны отработанным минутам, умноженным на коэффициент важности', () => {
    expect(PointsEngine.pointsForMinutes(30, 'IMPORTANT')).toBe(60)
    expect(PointsEngine.pointsForMinutes(30, 'NORMAL')).toBe(30)
    expect(PointsEngine.pointsForMinutes(30, 'UNIMPORTANT')).toBe(15)
  })

  test('после остановки трекинга баллы сразу видны в статистике', () => {
    const task = scheduleTask(
      makeTask({ id: 'task', title: 'Задача', importance: 'IMPORTANT' }),
      date,
      minuteOfDay(9, 0),
      60,
    )
    const session: TrackingSession = {
      id: 's',
      taskId: 'task',
      startedAtMillis: at(9, 0),
      endedAtMillis: null,
    }
    const stopped = TrackingEngine.stop({
      sessions: [session],
      sessionId: 's',
      nowMillis: at(9, 30),
      timeZone: zone,
      entryId: 'entry',
    })
    expect(stopped.entry).not.toBeNull()
    const entry = stopped.entry!

    const stats = StatisticsEngine.forPeriod({
      tasks: [task],
      entries: [entry],
      period: 'DAY',
      anchor: date,
    })

    expect(stats.points).toBe(60)
    expect(stats.actualMinutes).toBe(30)
  })
})
