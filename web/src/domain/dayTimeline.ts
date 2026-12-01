import type { LocalDate } from './dates'
import { MINUTES_PER_DAY, type Task } from './model'

export interface TimelineTask {
  readonly task: Task
  readonly startMinute: number
  readonly durationMinutes: number
  readonly lane: number
}

/** Kotlin's `IntRange`: `first..last` inclusive, `count` is 0 when the range is empty. */
export interface MinuteRange {
  readonly first: number
  readonly last: number
  readonly count: number
}

export interface DayTimeline {
  readonly date: LocalDate
  readonly wakeMinute: number
  readonly sleepMinute: number
  readonly tasks: TimelineTask[]
  readonly visibleMinutes: MinuteRange
  readonly laneCount: number
}

export const DayTimeline = {
  build(args: {
    date: LocalDate
    wakeMinute: number
    sleepMinute: number
    tasks: readonly Task[]
  }): DayTimeline {
    const { date, wakeMinute, sleepMinute, tasks } = args
    const scheduled = tasks
      .filter(
        (t) =>
          t.scheduledDate === date &&
          t.startMinute !== null &&
          t.durationMinutes > 0 &&
          t.startMinute < sleepMinute &&
          t.startMinute + t.durationMinutes > wakeMinute,
      )
      .sort((a, b) => a.startMinute! - b.startMinute! || a.durationMinutes - b.durationMinutes)

    // Overlapping tasks get separate lanes so they are drawn side by side; nothing is shifted in time.
    const laneEnds: number[] = []
    const timelineTasks = scheduled.map((task): TimelineTask => {
      const start = task.startMinute ?? 0
      const end = start + task.durationMinutes
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(end)
      } else {
        laneEnds[lane] = end
      }
      return { task, startMinute: start, durationMinutes: task.durationMinutes, lane }
    })
    const laneCount = timelineTasks.reduce((max, t) => Math.max(max, t.lane), 0) + 1
    // The sleep minute itself is not shown: the grid ends right before bedtime.
    const visibleMinutes: MinuteRange = {
      first: wakeMinute,
      last: sleepMinute - 1,
      count: Math.max(sleepMinute - wakeMinute, 0),
    }
    return { date, wakeMinute, sleepMinute, tasks: timelineTasks, visibleMinutes, laneCount }
  },
}

export function moveTask(tasks: readonly Task[], taskId: string, newStartMinute: number): Task[] {
  const clamped = Math.min(Math.max(newStartMinute, 0), MINUTES_PER_DAY - 1)
  return tasks.map((t) => (t.id === taskId ? { ...t, startMinute: clamped } : t))
}
