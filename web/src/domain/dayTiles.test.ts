import { describe, expect, test } from 'vitest'
import { DayTiles, localDate, makeTask, minuteOfDay, scheduleTask, type NewTask } from './index'

const date = localDate(2026, 11, 9)
const task = (fields: Omit<NewTask, 'title'> & { title?: string }) =>
  makeTask({ title: 'Задача', dueDate: date, ...fields })
const tilesOf = (tasks: ReturnType<typeof task>[], tracked: string[] = []) =>
  DayTiles.build({ tasks, date, trackedTaskIds: new Set(tracked) })
const iconOf = (fields: Parameters<typeof task>[0], tracked: string[] = []) => tilesOf([task(fields)], tracked)[0]!.icon

describe('DayTiles', () => {
  test('значок выполненной задачи — галочка', () => {
    expect(iconOf({ id: 'a', completed: true })).toBe('CHECK')
    // Done wins over a timer that was left running.
    expect(iconOf({ id: 'a', completed: true }, ['a'])).toBe('CHECK')
  })

  test('значок задачи, отмеченной «не выполнена», — крестик', () => {
    expect(iconOf({ id: 'a', notDone: true })).toBe('CROSS')
  })

  test('значок задачи, по которой идёт трекинг, — знак «плей»', () => {
    expect(iconOf({ id: 'a' }, ['a'])).toBe('PLAY')
  })

  test('у остальных задач значок — первая буква названия', () => {
    const [tile] = tilesOf([task({ id: 'a', title: '  позвонить маме' })])

    expect(tile!.icon).toBe('LETTER')
    expect(tile!.letter).toBe('П')
  })

  test('плитки идут по времени начала, задачи без времени — после них', () => {
    const at = (id: string, hour: number, created: number) =>
      scheduleTask(task({ id, createdAtMillis: created }), date, minuteOfDay(hour, 0), 30)
    const tiles = tilesOf([
      task({ id: 'free-1', createdAtMillis: 1 }),
      at('noon', 12, 2),
      task({ id: 'free-2', createdAtMillis: 3 }),
      at('morning', 9, 4),
    ])

    expect(tiles.map((t) => t.task.id)).toEqual(['morning', 'noon', 'free-1', 'free-2'])
    expect(tiles.map((t) => t.startMinute)).toEqual([minuteOfDay(9, 0), minuteOfDay(12, 0), null, null])
  })

  test('подзадачи отдельных плиток не получают', () => {
    const tiles = tilesOf([task({ id: 'parent' }), task({ id: 'child', parentId: 'parent' })])

    expect(tiles.map((t) => t.task.id)).toEqual(['parent'])
  })
})
