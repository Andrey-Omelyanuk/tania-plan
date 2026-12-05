import { describe, expect, test } from 'vitest'
import { PeriodCalendar, localDate, makeTask, minuteOfDay, scheduleTask } from './index'

const wednesday = localDate(2026, 11, 11)
const thursday = localDate(2026, 11, 12)

describe('PeriodCalendar', () => {
  test('в списке дня видны задачи с горизонтом «день» на эту дату', () => {
    const due = makeTask({ id: 'due', title: 'Позвонить', dueDate: wednesday })
    const placed = scheduleTask(makeTask({ id: 'placed', title: 'Зарядка', dueDate: wednesday }), wednesday, minuteOfDay(7, 0), 20)
    const otherDay = makeTask({ id: 'other', title: 'Купить хлеб', dueDate: thursday })
    const weekDue = makeTask({ id: 'week', title: 'Отчёт', horizon: 'WEEK', dueDate: wednesday })

    const list = PeriodCalendar.dayTasks([due, placed, otherDay, weekDue], wednesday)

    expect(list.map((t) => t.id)).toEqual(['due', 'placed'])
  })

  test('в списке дня видны задачи недели, месяца и года, поставленные на этот день на время', () => {
    const horizonTask = (id: string, horizon: 'WEEK' | 'MONTH' | 'YEAR', date = wednesday) =>
      scheduleTask(makeTask({ id, title: id, horizon, dueDate: localDate(2026, 12, 31) }), date, minuteOfDay(10, 0), 60)
    const unplaced = makeTask({ id: 'unplaced', title: 'Без времени', horizon: 'WEEK', dueDate: wednesday })

    const list = PeriodCalendar.dayTasks(
      [horizonTask('week', 'WEEK'), horizonTask('month', 'MONTH'), horizonTask('year', 'YEAR'), horizonTask('later', 'WEEK', thursday), unplaced],
      wednesday,
    )

    expect(list.map((t) => t.id)).toEqual(['week', 'month', 'year'])
  })
})
