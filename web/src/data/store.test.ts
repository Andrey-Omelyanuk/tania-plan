import { describe, expect, test } from 'vitest'
import {
  PointsEngine,
  ProgressCalculator,
  StatisticsEngine,
  TrackingEngine,
  isActive,
  localDate,
  makeTask,
  minuteOfDay,
  scheduleTask,
} from '../domain'
import type { PlannerData } from './plannerData'
import { MemoryStorage } from './storage'
import { PlannerStore } from './store'

const date = localDate(2026, 11, 9)

function sampleData(now: number): PlannerData {
  const task = scheduleTask(
    makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT', dueDate: date, createdAtMillis: 1 }),
    date,
    minuteOfDay(9, 0),
    60,
  )
  return {
    tasks: [task],
    sessions: [{ id: 's', taskId: 't', startedAtMillis: now - 5 * 60_000, endedAtMillis: null }],
    entries: [{ id: 'e', taskId: 't', minutes: 30, date, source: 'TRACKING' }],
    templates: [
      {
        id: 'tpl',
        name: 'Утро',
        items: [
          { title: 'Зарядка', importance: 'NORMAL', startMinute: minuteOfDay(8, 0), durationMinutes: 15, children: [] },
        ],
      },
    ],
    schedules: [
      {
        id: 'sched',
        title: 'Зарядка',
        importance: 'NORMAL',
        startMinute: null,
        durationMinutes: 0,
        frequency: 'DAILY',
        interval: 1,
        weekdays: [],
        dayOfMonth: null,
        anchorDate: date,
        enabled: true,
        generatedDates: [],
        createdAtMillis: 1,
      },
    ],
    diaryEntries: [{ date, expenditure: 500, intake: 2000, comment: 'Хороший день' }],
    dayMoods: [{ date, mood: 'JOY' }],
    workouts: [
      {
        id: 'w',
        title: 'Тренировка 1',
        dayOfWeek: 1,
        exercises: [
          {
            id: 'e',
            name: 'Присед',
            kind: 'STRENGTH',
            sets: 3,
            reference: 'Спина ровно',
            weights: [['20', '25', '']],
            reps: [['8', '6', '']],
            marks: [],
          },
        ],
        weekCount: 1,
      },
    ],
    settings: {
      wakeMinute: minuteOfDay(6, 0),
      sleepMinute: minuteOfDay(22, 0),
      progressMode: 'BY_TIME',
      themeMode: 'DARK',
      dayView: 'CLOCK',
    },
    dayOverrides: [],
    blogPosts: [],
    blogGoals: [],
    budgetItems: [],
    healthEvents: [],
    petVaccinations: [],
    relationshipCheckins: [],
    chores: [],
    shoppingItems: [],
    familyEvents: [],
  }
}

describe('PlannerStore', () => {
  test('после перезапуска задачи, трекинг, проценты и баллы остаются на месте', async () => {
    const storage = new MemoryStorage()
    const now = 1_800_000_000_000
    const data = sampleData(now)
    await new PlannerStore(storage).save(data)

    // A fresh store over the same storage is what a relaunched app sees.
    const reloaded = await new PlannerStore(storage).load()

    expect(reloaded.tasks).toEqual(data.tasks)
    expect(reloaded.sessions).toEqual(data.sessions)
    expect(reloaded.entries).toEqual(data.entries)
    expect(reloaded.templates).toEqual(data.templates)
    expect(reloaded.schedules).toEqual(data.schedules)
    expect(reloaded.diaryEntries).toEqual(data.diaryEntries)
    expect(reloaded.dayMoods).toEqual(data.dayMoods)
    expect(reloaded.workouts).toEqual(data.workouts)
    expect(reloaded.settings).toEqual(data.settings)

    const active = reloaded.sessions[0]!
    expect(isActive(active)).toBe(true)
    expect(TrackingEngine.elapsedMinutes(active, now)).toBeGreaterThanOrEqual(5)

    const progress = new ProgressCalculator(reloaded.tasks, reloaded.settings.progressMode, (id) =>
      PointsEngine.actualMinutes(reloaded.entries, id),
    ).percent('t')
    expect(progress).toBe(50)

    const stats = StatisticsEngine.forPeriod({
      tasks: reloaded.tasks,
      entries: reloaded.entries,
      period: 'DAY',
      anchor: date,
    })
    expect(stats.points).toBe(60)
  })

  test('трекинг продолжается после закрытия и повторного открытия приложения', async () => {
    const storage = new MemoryStorage()
    const now = 1_800_000_000_000
    await new PlannerStore(storage).save(sampleData(now))

    const reloaded = await new PlannerStore(storage).load()
    const session = reloaded.sessions[0]!

    expect(reloaded.sessions).toHaveLength(1)
    expect(isActive(session)).toBe(true)
    expect(TrackingEngine.elapsedMinutes(session, now + 7 * 60_000)).toBe(12)
  })

  test('выбранная тема сохраняется после перезапуска', async () => {
    const storage = new MemoryStorage()
    await new PlannerStore(storage).save(sampleData(1_800_000_000_000))

    const reloaded = await new PlannerStore(storage).load()

    expect(reloaded.settings.themeMode).toBe('DARK')
  })

  test('нечитаемые данные откладываются в сторону, а не затираются пустыми', async () => {
    const storage = new MemoryStorage('{ это не json')

    const loaded = await new PlannerStore(storage).load()

    expect(loaded.tasks).toEqual([])
    expect(storage.quarantined).toEqual(['{ это не json'])
  })
})
