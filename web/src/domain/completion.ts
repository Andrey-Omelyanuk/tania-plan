import type { LocalDate } from './dates'
import type { Task, TimeEntry } from './model'

export type CompletionOutcome =
  | { readonly type: 'Completed'; readonly tasks: Task[]; readonly entries: TimeEntry[] }
  | { readonly type: 'NeedsManualTime' }
  | { readonly type: 'Rejected'; readonly reason: string }

export const CompletionEngine = {
  complete(args: {
    taskId: string
    tasks: readonly Task[]
    entries: readonly TimeEntry[]
    manualMinutes: number | null
    today: LocalDate
    entryId: string
  }): CompletionOutcome {
    const { taskId, tasks, entries, manualMinutes, today, entryId } = args
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return { type: 'Rejected', reason: 'Задача не найдена' }
    if (task.completed) return { type: 'Completed', tasks: [...tasks], entries: [...entries] }

    const hasTrackedTime = entries.some((e) => e.taskId === taskId && e.minutes > 0)
    if (!hasTrackedTime && manualMinutes === null) return { type: 'NeedsManualTime' }
    if (!hasTrackedTime && manualMinutes !== null && manualMinutes <= 0) {
      return { type: 'Rejected', reason: 'Укажите затраченное время' }
    }

    const newEntry: TimeEntry | null =
      manualMinutes !== null && manualMinutes > 0
        ? {
            id: entryId,
            taskId,
            minutes: manualMinutes,
            date: task.scheduledDate ?? today,
            source: 'MANUAL',
          }
        : null
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, completed: true, notDone: false } : t,
    )
    return {
      type: 'Completed',
      tasks: updatedTasks,
      entries: newEntry === null ? [...entries] : [...entries, newEntry],
    }
  },

  markNotDone(taskId: string, tasks: readonly Task[]): Task[] {
    return tasks.map((t) => (t.id === taskId ? { ...t, notDone: true, completed: false } : t))
  },
}
