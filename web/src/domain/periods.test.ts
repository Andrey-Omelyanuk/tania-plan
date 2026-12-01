import { describe, expect, test } from 'vitest'
import { DayTimeline, localDate, makeTask, minuteOfDay, Periods, scheduleTask } from './index'

describe('PeriodsTest', () => {
  const monday = localDate(2026, 11, 9)

  test('задача видна в представлении своего горизонта', () => {
    const weekTask = makeTask({
      id: 'week',
      title: 'Сделать отчёт',
      horizon: 'WEEK',
      dueDate: localDate(2026, 11, 11),
    })
    const dayTask = makeTask({
      id: 'day',
      title: 'Позвонить',
      horizon: 'DAY',
      dueDate: monday,
    })

    const weekView = Periods.tasksForHorizon([weekTask, dayTask], 'WEEK', monday)

    expect(weekView.map((t) => t.id)).toEqual(['week'])
  })

  test('задача недели, месяца или года появляется в дневной сетке, только когда запланирована на конкретный день', () => {
    const task = makeTask({
      id: 'week',
      title: 'Сделать отчёт',
      horizon: 'WEEK',
      dueDate: localDate(2026, 11, 11),
    })

    expect(Periods.tasksScheduledOn([task], monday)).toEqual([])

    const scheduled = scheduleTask(task, monday, minuteOfDay(10, 0), 60)
    const timeline = DayTimeline.build({
      date: monday,
      wakeMinute: minuteOfDay(7, 0),
      sleepMinute: minuteOfDay(23, 0),
      tasks: [scheduled],
    })

    expect(timeline.tasks.map((t) => t.task.id)).toEqual(['week'])
  })
})
