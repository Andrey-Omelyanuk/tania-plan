import { describe, expect, test } from 'vitest'
import {
  DayTimeline,
  IMPORTANCE_COEFFICIENT,
  localDate,
  makeTask,
  minuteOfDay,
  moveTask,
  scheduleTask,
  TaskTree,
} from './index'

describe('DayAndTasksTest', () => {
  const date = localDate(2026, 11, 9)

  test('задаче задаются начало и длительность с точностью до минуты', () => {
    const task = makeTask({ id: '1', title: 'Позвонить' })
    const scheduled = scheduleTask(task, date, minuteOfDay(9, 37), 13)

    expect(scheduled.startMinute).toBe(577)
    expect(scheduled.durationMinutes).toBe(13)
    expect(scheduled.scheduledDate).toBe(date)
  })

  test('перетаскивание задачи меняет её время начала, а остальные задачи остаются на своих местах', () => {
    const first = scheduleTask(makeTask({ id: 'a', title: 'Первая' }), date, minuteOfDay(9, 0), 30)
    const second = scheduleTask(makeTask({ id: 'b', title: 'Вторая' }), date, minuteOfDay(10, 0), 45)

    const moved = moveTask([first, second], 'a', minuteOfDay(11, 15))

    expect(moved.find((t) => t.id === 'a')!.startMinute).toBe(minuteOfDay(11, 15))
    expect(moved.find((t) => t.id === 'a')!.durationMinutes).toBe(30)
    expect(moved.find((t) => t.id === 'b')!.startMinute).toBe(minuteOfDay(10, 0))
    expect(moved.find((t) => t.id === 'b')!.durationMinutes).toBe(45)
  })

  test('пересекающиеся задачи видны в сетке одновременно', () => {
    const first = scheduleTask(makeTask({ id: 'a', title: 'Первая' }), date, minuteOfDay(9, 0), 60)
    const second = scheduleTask(makeTask({ id: 'b', title: 'Вторая' }), date, minuteOfDay(9, 30), 60)

    const timeline = DayTimeline.build({
      date,
      wakeMinute: minuteOfDay(7, 0),
      sleepMinute: minuteOfDay(23, 0),
      tasks: [first, second],
    })

    expect(timeline.tasks).toHaveLength(2)
    expect(timeline.laneCount).toBe(2)
    expect(new Set(timeline.tasks.map((t) => t.lane))).toEqual(new Set([0, 1]))
  })

  test('дневная сетка показывает только время бодрствования', () => {
    const timeline = DayTimeline.build({
      date,
      wakeMinute: minuteOfDay(7, 30),
      sleepMinute: minuteOfDay(23, 15),
      tasks: [],
    })

    expect(timeline.visibleMinutes.first).toBe(minuteOfDay(7, 30))
    expect(timeline.visibleMinutes.last).toBe(minuteOfDay(23, 14))
    expect(timeline.visibleMinutes.count).toBe(minuteOfDay(23, 15) - minuteOfDay(7, 30))
  })

  test('у задачи есть важность', () => {
    const task = makeTask({ id: '1', title: 'Задача', importance: 'IMPORTANT' })

    expect(task.importance).toBe('IMPORTANT')
    expect(IMPORTANCE_COEFFICIENT[task.importance]).toBe(2)
    expect(IMPORTANCE_COEFFICIENT.NORMAL).toBe(1)
    expect(IMPORTANCE_COEFFICIENT.UNIMPORTANT).toBe(0.5)
  })

  test('у задачи есть горизонт', () => {
    const task = makeTask({ id: '1', title: 'Задача', horizon: 'WEEK' })

    expect(task.horizon).toBe('WEEK')
  })

  test('у задачи есть срок', () => {
    const task = makeTask({ id: '1', title: 'Задача', dueDate: date })

    expect(task.dueDate).toBe(date)
  })

  test('подзадачи вкладываются друг в друга без ограничения глубины', () => {
    const tasks = [1, 2, 3, 4, 5, 6].map((level) =>
      makeTask({
        id: String(level),
        parentId: level === 1 ? null : String(level - 1),
        title: `Уровень ${level}`,
        createdAtMillis: level,
      }),
    )
    const tree = new TaskTree(tasks)

    expect(tree.depth('6')).toBe(5)
    expect(tree.leafDescendants('1').map((t) => t.id)).toEqual(['6'])
    expect(tree.descendants('1')).toHaveLength(5)
  })
})
