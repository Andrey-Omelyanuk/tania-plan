import { describe, expect, it } from 'vitest'
import {
  DayScheduleSettings,
  Periods,
  RolloverEngine,
  TrackingEngine,
  dateOf,
  daysBetween,
  isActive,
  minuteOfDayAt,
  type Horizon,
} from '../domain'
import type { PlannerData } from '../data/plannerData'
import { deserialize, serialize } from '../data/serialization'
import { buildSeedData } from './seed'

const ZONE = 'Europe/Moscow'
const AFTERNOON = Date.parse('2026-11-09T14:07:20+03:00')
const ANOTHER_DAY_EVENING = Date.parse('2027-02-17T18:42:20+03:00')
const JUST_AFTER_MIDNIGHT = Date.parse('2026-12-05T00:10:00+03:00')
const JUST_BEFORE_MIDNIGHT = Date.parse('2026-12-05T23:50:00+03:00')

/** The seed as seen from its own moment: days and minutes relative to now, ids replaced by titles. */
function picture(data: PlannerData, nowMillis: number) {
  const today = dateOf(nowMillis, ZONE)
  const nowMinute = minuteOfDayAt(nowMillis, ZONE)
  const anchor = nowMinute - (nowMinute % 5)
  const titleOf = (id: string | null) => data.tasks.find((t) => t.id === id)?.title ?? null
  const dueOf = (horizon: Horizon, due: string | null) =>
    due === null ? null : horizon === 'DAY' ? daysBetween(today, due) : due === Periods.range(horizon, today).endInclusive

  return {
    tasks: data.tasks.map((t) => ({
      title: t.title,
      parent: titleOf(t.parentId),
      importance: t.importance,
      horizon: t.horizon,
      due: dueOf(t.horizon, t.dueDate),
      day: t.scheduledDate === null ? null : daysBetween(today, t.scheduledDate),
      start: t.scheduledDate === today && t.startMinute !== null ? t.startMinute - anchor : t.startMinute,
      duration: t.durationMinutes,
      completed: t.completed,
      notDone: t.notDone,
      rolledOver: t.rolledOver,
    })),
    entries: data.entries.map((e) => ({
      task: titleOf(e.taskId),
      minutes: e.minutes,
      day: daysBetween(today, e.date),
      source: e.source,
    })),
    sessions: data.sessions.map((s) => {
      const day = dateOf(s.startedAtMillis, ZONE)
      const minute = minuteOfDayAt(s.startedAtMillis, ZONE)
      return {
        task: titleOf(s.taskId),
        day: daysBetween(today, day),
        start: day === today ? minute - anchor : minute,
        minutes: s.endedAtMillis === null ? null : Math.round((s.endedAtMillis - s.startedAtMillis) / 60_000),
      }
    }),
    templates: data.templates.map(({ name, items }) => ({ name, items })),
    settings: data.settings,
  }
}

function todayOf(data: PlannerData, nowMillis: number) {
  const today = dateOf(nowMillis, ZONE)
  return {
    today,
    nowMinute: minuteOfDayAt(nowMillis, ZONE),
    wake: DayScheduleSettings.wakeMinute(today, data.settings, data.dayOverrides),
    sleep: DayScheduleSettings.sleepMinute(today, data.settings, data.dayOverrides),
    slots: data.tasks.filter((t) => t.scheduledDate === today && t.startMinute !== null),
  }
}

describe('Тестовые данные', () => {
  it('тестовые данные строятся от текущего момента: в другой день и час картина та же', () => {
    const first = picture(buildSeedData({ nowMillis: AFTERNOON, timeZone: ZONE }), AFTERNOON)
    const second = picture(buildSeedData({ nowMillis: ANOTHER_DAY_EVENING, timeZone: ZONE }), ANOTHER_DAY_EVENING)

    expect(second).toEqual(first)
  })

  it('сейчас идёт трекинг задачи, в слот которой попадает текущее время', () => {
    for (const now of [AFTERNOON, JUST_AFTER_MIDNIGHT, JUST_BEFORE_MIDNIGHT]) {
      const data = buildSeedData({ nowMillis: now, timeZone: ZONE })
      const { today, nowMinute } = todayOf(data, now)
      const running = data.sessions.filter(isActive)
      const task = data.tasks.find((t) => t.id === running[0]?.taskId)

      expect(running).toHaveLength(1)
      expect(task?.scheduledDate).toBe(today)
      expect(task!.startMinute!).toBeLessThanOrEqual(nowMinute)
      expect(task!.startMinute! + task!.durationMinutes).toBeGreaterThan(nowMinute)
      expect(TrackingEngine.elapsedMinutes(running[0]!, now)).toBeGreaterThan(0)
    }
  })

  it('около полуночи задачи сегодня остаются внутри суток и видны на ленте', () => {
    for (const now of [JUST_AFTER_MIDNIGHT, JUST_BEFORE_MIDNIGHT]) {
      const data = buildSeedData({ nowMillis: now, timeZone: ZONE })
      const { nowMinute, wake, sleep, slots } = todayOf(data, now)

      expect(wake).toBeLessThanOrEqual(nowMinute)
      expect(sleep).toBeGreaterThan(nowMinute)
      for (const task of slots) {
        expect(task.startMinute!).toBeGreaterThanOrEqual(wake)
        expect(task.startMinute! + task.durationMinutes).toBeLessThanOrEqual(sleep)
      }
      expect(data.sessions.every((s) => (s.endedAtMillis ?? now) <= now)).toBe(true)
    }
  })

  it('днём задачи сегодня помещаются в обычные часы бодрствования', () => {
    const data = buildSeedData({ nowMillis: AFTERNOON, timeZone: ZONE })

    expect(data.dayOverrides).toEqual([])
  })

  it('запуск приложения не переносит тестовые задачи', () => {
    for (const now of [AFTERNOON, JUST_AFTER_MIDNIGHT, JUST_BEFORE_MIDNIGHT]) {
      const data = buildSeedData({ nowMillis: now, timeZone: ZONE })

      expect(RolloverEngine.rollOverTo(data.tasks, dateOf(now, ZONE)).movedTaskIds.size).toBe(0)
    }
  })

  it('тестовые данные без потерь проходят через файл планировщика', () => {
    const data = buildSeedData({ nowMillis: AFTERNOON, timeZone: ZONE })
    const ids = [...data.tasks, ...data.sessions, ...data.entries, ...data.templates].map((x) => x.id)
    const taskIds = new Set(data.tasks.map((t) => t.id))

    expect(deserialize(serialize(data))).toEqual(data)
    expect(new Set(ids).size).toBe(ids.length)
    expect(data.tasks.every((t) => t.parentId === null || taskIds.has(t.parentId))).toBe(true)
    expect([...data.sessions, ...data.entries].every((x) => taskIds.has(x.taskId))).toBe(true)
  })
})
