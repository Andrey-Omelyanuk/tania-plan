import { minDate, plusDays, type LocalDate } from './dates'
import type { Task } from './model'

export interface RolloverResult {
  tasks: Task[]
  movedTaskIds: Set<string>
}

export const RolloverEngine = {
  rollOver(tasks: readonly Task[], fromDate: LocalDate, toDate: LocalDate): RolloverResult {
    const moved = new Set<string>()
    const updated = tasks.map((task) => {
      if (task.scheduledDate === fromDate && !task.completed && !task.notDone) {
        moved.add(task.id)
        return { ...task, scheduledDate: toDate, rolledOver: true }
      }
      return task
    })
    return { tasks: updated, movedTaskIds: moved }
  },

  // Walks day by day rather than jumping straight to today, so a task missed for several days
  // passes through every missed day and ends on today, still marked as rolled over.
  rollOverTo(tasks: readonly Task[], today: LocalDate): RolloverResult {
    const earliest = minDate(tasks.flatMap((t) => (t.scheduledDate === null ? [] : [t.scheduledDate])))
    if (earliest === null || earliest >= today) return { tasks: [...tasks], movedTaskIds: new Set() }

    let current: Task[] = [...tasks]
    const moved = new Set<string>()
    let date = earliest
    let guard = 0
    while (date < today && guard < 3_660) {
      const next = plusDays(date, 1)
      const result = RolloverEngine.rollOver(current, date, next)
      current = result.tasks
      result.movedTaskIds.forEach((id) => moved.add(id))
      date = next
      guard += 1
    }
    return { tasks: current, movedTaskIds: moved }
  },
}
