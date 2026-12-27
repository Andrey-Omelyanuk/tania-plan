import { describe, expect, test } from 'vitest'
import { TaskBatch, localDate, makeTask, minuteOfDay, scheduleTask } from './index'

const date = localDate(2026, 11, 9)
const tomorrow = localDate(2026, 11, 10)

describe('TaskBatch', () => {
  test('перенос на дату меняет срок и дату в сетке только у выбранных задач', () => {
    const scheduled = scheduleTask(
      makeTask({ id: 'a', title: 'Звонок', dueDate: date }),
      date,
      minuteOfDay(9, 0),
      30,
    )
    const free = makeTask({ id: 'b', title: 'Купить хлеб', dueDate: date })
    const other = makeTask({ id: 'c', title: 'Не трогать', dueDate: date })

    const moved = TaskBatch.moveToDate([scheduled, free, other], new Set(['a', 'b']), tomorrow)

    expect(moved.find((task) => task.id === 'a')).toMatchObject({
      dueDate: tomorrow,
      scheduledDate: tomorrow,
      startMinute: minuteOfDay(9, 0),
      durationMinutes: 30,
    })
    expect(moved.find((task) => task.id === 'b')).toMatchObject({
      dueDate: tomorrow,
      scheduledDate: null,
    })
    expect(moved.find((task) => task.id === 'c')).toEqual(other)
  })

  test('объединение создаёт новую основную задачу с пустым названием', () => {
    const first = makeTask({ id: 'a', title: 'Первая', dueDate: date, importance: 'IMPORTANT' })
    const second = makeTask({ id: 'b', title: 'Вторая', dueDate: date, importance: 'UNIMPORTANT' })

    const result = TaskBatch.merge([first, second], new Set(['a', 'b']), 'parent', 100)

    const parent = result!.tasks.find((task) => task.id === 'parent')!
    expect(parent).toMatchObject({
      title: '',
      parentId: null,
      horizon: 'DAY',
      dueDate: date,
      scheduledDate: null,
      startMinute: null,
      durationMinutes: 0,
      completed: false,
      notDone: false,
    })
  })

  test('объединённые задачи становятся подзадачами новой основной', () => {
    const first = makeTask({ id: 'a', title: 'Первая', dueDate: date })
    const second = makeTask({ id: 'b', title: 'Вторая', dueDate: date })

    const result = TaskBatch.merge([first, second], new Set(['a', 'b']), 'parent', 100)

    expect(result!.parentId).toBe('parent')
    expect(result!.tasks.filter((task) => task.parentId === 'parent').map((task) => task.id)).toEqual(['a', 'b'])
  })
})
