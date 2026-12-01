import type { LocalDate } from './dates'
import type { Task, TimeEntry } from './model'
import { Periods, inRange, type PeriodType } from './periods'
import { PointsEngine } from './points'
import { TaskTree } from './taskTree'

export interface PeriodStatistics {
  readonly points: number
  readonly plannedMinutes: number
  readonly actualMinutes: number
  readonly completedTasks: number
  readonly totalTasks: number
}

export const StatisticsEngine = {
  forPeriod(args: {
    tasks: readonly Task[]
    entries: readonly TimeEntry[]
    period: PeriodType
    anchor: LocalDate
  }): PeriodStatistics {
    const { tasks, entries, period, anchor } = args
    const range = Periods.range(period, anchor)
    const tree = new TaskTree(tasks)
    const byId = new Map(tasks.map((t) => [t.id, t]))

    const periodTasks = tasks.filter(
      (t) => inRange(range, t.scheduledDate) || inRange(range, t.dueDate),
    )
    const leaves = periodTasks.filter((t) => tree.childrenOf(t.id).length === 0)
    const planned = leaves.reduce((sum, t) => sum + t.durationMinutes, 0)

    const counted = entries.filter(
      (e) => inRange(range, e.date) && byId.get(e.taskId)?.notDone !== true,
    )
    const actual = counted.reduce((sum, e) => sum + e.minutes, 0)
    const points = counted.reduce((sum, e) => {
      const task = byId.get(e.taskId)
      return sum + (task ? PointsEngine.pointsFor(e, task) : 0)
    }, 0)

    return {
      points,
      plannedMinutes: planned,
      actualMinutes: actual,
      completedTasks: leaves.filter((t) => t.completed).length,
      totalTasks: leaves.length,
    }
  },
}
