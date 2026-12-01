import { IMPORTANCE_COEFFICIENT, type Importance, type Task, type TimeEntry } from './model'

export const PointsEngine = {
  pointsForMinutes(minutes: number, importance: Importance): number {
    return Math.max(minutes, 0) * IMPORTANCE_COEFFICIENT[importance]
  },

  pointsFor(entry: TimeEntry, task: Task): number {
    return task.notDone ? 0 : PointsEngine.pointsForMinutes(entry.minutes, task.importance)
  },

  actualMinutes(entries: readonly TimeEntry[], taskId: string): number {
    return entries.filter((e) => e.taskId === taskId).reduce((sum, e) => sum + e.minutes, 0)
  },
}
