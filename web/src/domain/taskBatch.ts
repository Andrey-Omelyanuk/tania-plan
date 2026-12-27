import type { LocalDate } from './dates'
import { makeTask, type Task } from './model'

/** Bulk operations on selected tasks. Pure, so the UI only picks ids and the repository saves. */
export const TaskBatch = {
  /** Moves selected tasks to a calendar day: due date changes, and a time slot moves with it. */
  moveToDate(tasks: readonly Task[], taskIds: ReadonlySet<string>, date: LocalDate): Task[] {
    return tasks.map((task) =>
      taskIds.has(task.id)
        ? {
            ...task,
            dueDate: date,
            scheduledDate: task.scheduledDate === null ? null : date,
          }
        : task,
    )
  },

  /**
   * Wraps selected tasks into a new parent with an empty title. The parent takes the horizon and
   * due date of the first selected task so it stays in the same view.
   */
  merge(
    tasks: readonly Task[],
    taskIds: ReadonlySet<string>,
    newId: string,
    createdAtMillis: number,
  ): { tasks: Task[]; parentId: string } | null {
    const selected = tasks.filter((task) => taskIds.has(task.id))
    if (selected.length === 0) return null
    const first = selected[0]!
    const parent = makeTask({
      id: newId,
      title: '',
      horizon: first.horizon,
      dueDate: first.dueDate,
      createdAtMillis,
    })
    const children = tasks.map((task) => (taskIds.has(task.id) ? { ...task, parentId: newId } : task))
    return { tasks: [...children, parent], parentId: newId }
  },
}
