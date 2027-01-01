import type { LocalDate } from './dates'
import { isScheduled, type Task, type TimeEntry } from './model'
import { TaskTree } from './taskTree'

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
    // A task already placed on the day grid knows its planned duration, so completing it
    // should not ask for the same time again. Tracked tasks keep their tracked entries only.
    const scheduledMinutes = !hasTrackedTime && isScheduled(task) ? task.durationMinutes : null
    const minutesToUse = manualMinutes ?? scheduledMinutes
    if (!hasTrackedTime && minutesToUse === null) return { type: 'NeedsManualTime' }
    if (!hasTrackedTime && minutesToUse !== null && minutesToUse <= 0) {
      return { type: 'Rejected', reason: 'Укажите затраченное время' }
    }

    const newEntry: TimeEntry | null =
      minutesToUse !== null && minutesToUse > 0
        ? {
            id: entryId,
            taskId,
            minutes: minutesToUse,
            date: task.scheduledDate ?? today,
            source: 'MANUAL',
          }
        : null
    const subtree = new TaskTree(tasks).descendants(taskId).map((item) => item.id)
    const completedIds = new Set([taskId, ...subtree])
    const updatedTasks = tasks.map((t) => {
      if (!completedIds.has(t.id)) return t
      const next = { ...t, completed: true, notDone: false }
      return t.id === taskId ? { ...next, completionEntryId: newEntry?.id ?? null } : next
    })
    return {
      type: 'Completed',
      tasks: updatedTasks,
      entries: newEntry === null ? [...entries] : [...entries, newEntry],
    }
  },

  markNotDone(taskId: string, tasks: readonly Task[]): Task[] {
    const subtree = new TaskTree(tasks).descendants(taskId).map((item) => item.id)
    const ids = new Set([taskId, ...subtree])
    return tasks.map((t) => (ids.has(t.id) ? { ...t, notDone: true, completed: false } : t))
  },

  reopen(args: { taskId: string; tasks: readonly Task[]; entries: readonly TimeEntry[] }): {
    tasks: Task[]
    entries: TimeEntry[]
  } {
    const { taskId, tasks, entries } = args
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return { tasks: [...tasks], entries: [...entries] }
    const ids = new Set([taskId, ...new TaskTree(tasks).descendants(taskId).map((item) => item.id)])
    const completionEntryIds = new Set(
      tasks.flatMap((item) =>
        ids.has(item.id) && item.completionEntryId !== null ? [item.completionEntryId] : [],
      ),
    )
    return {
      tasks: tasks.map((item) =>
        ids.has(item.id)
          ? { ...item, completed: false, notDone: false, completionEntryId: null }
          : item,
      ),
      entries:
        completionEntryIds.size === 0
          ? [...entries]
          : entries.filter((entry) => !completionEntryIds.has(entry.id)),
    }
  },
}
