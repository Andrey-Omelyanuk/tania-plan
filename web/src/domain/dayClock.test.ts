import { describe, expect, test } from 'vitest'
import {
  DEFAULT_SETTINGS,
  DayClock,
  DayScheduleSettings,
  DayTimeline,
  localDate,
  makeTask,
  minuteOfDay,
  scheduleTask,
  type DayOverride,
} from './index'

const date = localDate(2026, 11, 9)
const CENTER = { x: 150, y: 150 }

function clockFor(tasks = [scheduleTask(makeTask({ id: 'a', title: 'Задача' }), date, minuteOfDay(9, 0), 60)]) {
  return DayClock.build(
    DayTimeline.build({ date, wakeMinute: minuteOfDay(7, 0), sleepMinute: minuteOfDay(23, 0), tasks }),
  )
}

describe('DayClock', () => {
  test('круглые часы занимают один круг от подъёма до отбоя этого дня', () => {
    const overrides: DayOverride[] = [{ date, wakeMinute: minuteOfDay(8, 0), sleepMinute: minuteOfDay(22, 0) }]
    const wake = DayScheduleSettings.wakeMinute(date, DEFAULT_SETTINGS, overrides)
    const sleep = DayScheduleSettings.sleepMinute(date, DEFAULT_SETTINGS, overrides)

    const face = DayClock.build(DayTimeline.build({ date, wakeMinute: wake, sleepMinute: sleep, tasks: [] }))

    expect([face.wakeMinute, face.sleepMinute]).toEqual([minuteOfDay(8, 0), minuteOfDay(22, 0)])
    expect(DayClock.angleOf(face.wakeMinute, wake, sleep)).toBe(0)
    expect(DayClock.angleOf(face.sleepMinute, wake, sleep)).toBe(360)
    expect(DayClock.angleOf(minuteOfDay(15, 0), wake, sleep)).toBe(180)
  })

  test('подъём на круглых часах сверху, время идёт по часовой стрелке', () => {
    const wake = minuteOfDay(7, 0)
    const sleep = minuteOfDay(23, 0)
    const at = (minute: number) => DayClock.point(DayClock.angleOf(minute, wake, sleep), 100, CENTER)

    const top = at(wake)
    const quarterLater = at(minuteOfDay(11, 0))
    const halfLater = at(minuteOfDay(15, 0))

    expect(top.x).toBeCloseTo(150)
    expect(top.y).toBeCloseTo(50)
    // A quarter of waking time later the point is on the right: the clock runs clockwise.
    expect(quarterLater.x).toBeCloseTo(250)
    expect(quarterLater.y).toBeCloseTo(150)
    expect(halfLater.y).toBeCloseTo(250)
  })

  test('на круглых часах деление стоит на каждом целом часе бодрствования: при 07:00–23:00 их 16', () => {
    const marks = DayClock.hourMarks(minuteOfDay(7, 0), minuteOfDay(23, 0))

    expect(marks).toHaveLength(16)
    expect(marks[0]).toBe(minuteOfDay(7, 0))
    expect(marks.at(-1)).toBe(minuteOfDay(22, 0))
    expect(DayClock.hourMarks(minuteOfDay(7, 30), minuteOfDay(23, 0))[0]).toBe(minuteOfDay(8, 0))
  })

  test('задача на круглых часах — дуга от её начала до конца', () => {
    const [arc] = clockFor().arcs

    // 09:00–10:00 within 07:00–23:00: 2/16 and 3/16 of the turn.
    expect(arc!.startAngle).toBe(45)
    expect(arc!.endAngle).toBe(67.5)
  })

  test('пересекающиеся задачи на круглых часах лежат на разных кольцах', () => {
    const face = clockFor([
      scheduleTask(makeTask({ id: 'a', title: 'Первая' }), date, minuteOfDay(9, 0), 60),
      scheduleTask(makeTask({ id: 'b', title: 'Вторая' }), date, minuteOfDay(9, 30), 60),
      scheduleTask(makeTask({ id: 'c', title: 'Третья' }), date, minuteOfDay(12, 0), 30),
    ])
    const ringOf = (id: string) => face.arcs.find((a) => a.task.id === id)!.ring

    expect(ringOf('a')).not.toBe(ringOf('b'))
    expect(ringOf('c')).toBe(0)
    expect(face.ringCount).toBe(2)
  })

  test('дугу на круглых часах нельзя утащить за подъём или отбой', () => {
    const wake = minuteOfDay(7, 0)
    const sleep = minuteOfDay(23, 0)
    const drag = (startMinute: number, degrees: number) =>
      DayClock.draggedStart({ startMinute, durationMinutes: 60, degrees, wakeMinute: wake, sleepMinute: sleep })
    // Pointer angles are read around the center; past the top they wrap from 359° to 0°.
    const angle = (minute: number) => DayClock.angleAt(DayClock.point(DayClock.angleOf(minute, wake, sleep), 80, CENTER), CENTER)

    // Dragging the evening task forward over the top keeps it at bedtime instead of jumping to the morning.
    const overTheTop = DayClock.turn(angle(minuteOfDay(22, 30)), angle(minuteOfDay(7, 30)))
    expect(overTheTop).toBeCloseTo(22.5)
    expect(drag(minuteOfDay(21, 30), overTheTop)).toBe(minuteOfDay(22, 0))
    expect(drag(minuteOfDay(8, 0), -90)).toBe(wake)
    expect(drag(minuteOfDay(9, 0), 22.5)).toBe(minuteOfDay(10, 0))
  })
})
