import { describe, expect, test } from 'vitest'
import { isActive, localDate, makeTask, minuteOfDay, scheduleTask } from '../domain'
import { PlannerRepository } from './repository'
import { InvalidDataError } from './serialization'
import { MemoryStorage } from './storage'
import { PlannerStore } from './store'

const date = localDate(2026, 11, 9)
const at = (hour: number, minute: number) => Date.UTC(2026, 10, 9, hour, minute)

function repository(storage = new MemoryStorage(), clock: () => number = () => at(9, 0)) {
  let n = 0
  return new PlannerRepository(new PlannerStore(storage), clock, 'UTC', () => `id-${++n}`)
}

// A saved file with every field written out, including explicit nulls.
const savedFile = JSON.stringify({
  tasks: [
    {
      id: 'a1',
      parentId: null,
      title: 'Пробежка',
      importance: 'IMPORTANT',
      horizon: 'DAY',
      dueDate: '2026-11-09',
      scheduledDate: '2026-11-09',
      startMinute: 480,
      durationMinutes: 45,
      completed: true,
      notDone: false,
      rolledOver: false,
      createdAtMillis: 1,
    },
  ],
  sessions: [{ id: 's1', taskId: 'a1', startedAtMillis: 1_800_000_000_000, endedAtMillis: 1_800_002_700_000 }],
  entries: [{ id: 'e1', taskId: 'a1', minutes: 45, date: '2026-11-09', source: 'TRACKING' }],
  templates: [],
  settings: { wakeMinute: 360, sleepMinute: 1320, progressMode: 'BY_TIME', themeMode: 'DARK' },
  dayOverrides: [{ date: '2026-11-10', wakeMinute: 540, sleepMinute: null }],
})

describe('PlannerRepository', () => {
  test('если трекинг идёт, отметка «выполнено» останавливает его и засчитывает время', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(
      scheduleTask(makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT' }), date, minuteOfDay(9, 0), 60),
    )
    repo.startTracking('t')

    now = at(9, 10)
    const outcome = repo.completeTask('t', null)

    expect(outcome.type).toBe('Completed')
    expect(repo.data.sessions.some(isActive)).toBe(false)
    expect(repo.data.entries).toHaveLength(1)
    expect(repo.data.entries[0]!.minutes).toBe(10)
    expect(repo.data.tasks[0]!.completed).toBe(true)
  })

  test('каждое изменение сразу сохраняется в хранилище', async () => {
    const storage = new MemoryStorage()
    const repo = repository(storage)
    repo.addTask(makeTask({ id: 't', title: 'Задача' }))
    await repo.flush()

    const relaunched = repository(storage)
    await relaunched.load()

    expect(relaunched.data.tasks.map((t) => t.title)).toEqual(['Задача'])
  })

  test('файл с данными загружается со всеми задачами, трекингом и настройками', () => {
    const repo = repository()

    repo.importText(savedFile)

    expect(repo.data.tasks[0]).toMatchObject({ id: 'a1', title: 'Пробежка', importance: 'IMPORTANT', completed: true })
    expect(repo.data.sessions[0]).toMatchObject({ id: 's1', endedAtMillis: 1_800_002_700_000 })
    expect(repo.data.entries[0]).toMatchObject({ minutes: 45, date: '2026-11-09' })
    // The file predates the day view setting, so it gets the default.
    expect(repo.data.settings).toEqual({
      wakeMinute: 360,
      sleepMinute: 1320,
      progressMode: 'BY_TIME',
      themeMode: 'DARK',
      dayView: 'VERTICAL',
    })
    expect(repo.data.dayOverrides).toEqual([{ date: '2026-11-10', wakeMinute: 540, sleepMinute: null }])
  })

  test('выгруженный файл загружается обратно без потерь', () => {
    const source = repository()
    source.importText(savedFile)
    source.addTask(makeTask({ id: 'b', title: 'Ещё одна', parentId: 'a1', createdAtMillis: 2 }))

    const target = repository()
    target.importText(source.exportText())

    expect(target.data).toEqual(source.data)
  })

  test('чужой файл не загружается и данные не меняются', () => {
    const repo = repository()
    repo.addTask(makeTask({ id: 't', title: 'Задача' }))

    expect(() => repo.importText('<html>не то</html>')).toThrow(InvalidDataError)
    expect(repo.data.tasks.map((t) => t.id)).toEqual(['t'])
  })
})
