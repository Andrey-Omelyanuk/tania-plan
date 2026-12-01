import type { LocalDate } from './dates'
import { makeTask, type Importance, type Task } from './model'

export interface TemplateItem {
  readonly title: string
  readonly importance: Importance
  readonly startMinute: number | null
  readonly durationMinutes: number
  readonly children: TemplateItem[]
}

export interface TaskTemplate {
  readonly id: string
  readonly name: string
  readonly items: TemplateItem[]
}

export const TemplateEngine = {
  fromTask(args: {
    templateId: string
    name: string
    rootTaskId: string
    tasks: readonly Task[]
  }): TaskTemplate | null {
    const { templateId, name, rootTaskId, tasks } = args
    const root = tasks.find((t) => t.id === rootTaskId)
    if (!root) return null

    const build = (task: Task, seen: Set<string>): TemplateItem => {
      seen.add(task.id)
      return {
        title: task.title,
        importance: task.importance,
        startMinute: task.startMinute,
        durationMinutes: task.durationMinutes,
        children: tasks
          .filter((t) => t.parentId === task.id && !seen.has(t.id))
          .sort((a, b) => a.createdAtMillis - b.createdAtMillis)
          .map((t) => build(t, seen)),
      }
    }

    return { id: templateId, name, items: [build(root, new Set())] }
  },

  apply(args: {
    template: TaskTemplate
    date: LocalDate
    createdAt?: () => number
    idFactory: () => string
  }): Task[] {
    const { template, date, createdAt = () => 0, idFactory } = args
    const result: Task[] = []
    let order = 0

    const create = (item: TemplateItem, parentId: string | null) => {
      const id = idFactory()
      const scheduled = item.startMinute !== null && item.durationMinutes > 0
      result.push(
        makeTask({
          id,
          parentId,
          title: item.title,
          importance: item.importance,
          horizon: 'DAY',
          dueDate: date,
          scheduledDate: scheduled ? date : null,
          startMinute: item.startMinute,
          durationMinutes: item.durationMinutes,
          // Keeps the template's sibling order, which the tree sorts by creation time.
          createdAtMillis: createdAt() + order,
        }),
      )
      order += 1
      item.children.forEach((child) => create(child, id))
    }

    template.items.forEach((item) => create(item, null))
    return result
  },
}
