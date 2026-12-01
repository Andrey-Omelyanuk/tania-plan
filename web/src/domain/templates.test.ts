import { describe, expect, test } from 'vitest'
import {
  localDate,
  makeTask,
  minuteOfDay,
  scheduleTask,
  TemplateEngine,
  type Task,
  type TaskTemplate,
} from './index'

function single<T>(items: readonly T[]): T {
  expect(items).toHaveLength(1)
  return items[0]!
}

function nonNull<T>(value: T | null): T {
  expect(value).not.toBeNull()
  return value!
}

describe('TemplatesTest', () => {
  const date = localDate(2026, 11, 9)

  function sourceTasks(): Task[] {
    const root = scheduleTask(
      makeTask({ id: 'root', title: 'Утро', importance: 'IMPORTANT', createdAtMillis: 1 }),
      date,
      minuteOfDay(8, 0),
      60,
    )
    const child = makeTask({
      id: 'child',
      parentId: 'root',
      title: 'Зарядка',
      importance: 'UNIMPORTANT',
      durationMinutes: 15,
      createdAtMillis: 2,
    })
    return [root, child]
  }

  function morningTemplate(): TaskTemplate | null {
    return TemplateEngine.fromTask({
      templateId: 'tpl',
      name: 'Утро',
      rootTaskId: 'root',
      tasks: sourceTasks(),
    })
  }

  test('шаблон сохраняет задачи и подзадачи с длительностями и важностью', () => {
    const template = morningTemplate()
    const item = single(nonNull(template).items)

    expect(item.title).toBe('Утро')
    expect(item.importance).toBe('IMPORTANT')
    expect(item.durationMinutes).toBe(60)
    expect(single(item.children).title).toBe('Зарядка')
    expect(single(item.children).importance).toBe('UNIMPORTANT')
    expect(single(item.children).durationMinutes).toBe(15)
  })

  test('применение шаблона создаёт на выбранном дне копию задач и подзадач', () => {
    const template = nonNull(morningTemplate())
    let counter = 0
    const applied = TemplateEngine.apply({ template, date, idFactory: () => `new-${counter++}` })

    const root = applied.find((t) => t.parentId === null)!
    const child = applied.find((t) => t.parentId === root.id)!

    expect(root.title).toBe('Утро')
    expect(root.scheduledDate).toBe(date)
    expect(root.startMinute).toBe(minuteOfDay(8, 0))
    expect(child.title).toBe('Зарядка')
    expect(root.id).not.toBe('root')
    expect(child.id).not.toBe('child')
    expect(applied).toHaveLength(2)
  })

  test('изменение созданной из шаблона задачи не меняет шаблон', () => {
    const template = nonNull(morningTemplate())
    let counter = 0
    const first = TemplateEngine.apply({ template, date, idFactory: () => `new-${counter++}` })
    const changed = first.map((t) => (t.parentId === null ? { ...t, title: 'Другое' } : t))
    const second = TemplateEngine.apply({ template, date, idFactory: () => `other-${counter++}` })

    expect(single(template.items).title).toBe('Утро')
    expect(second.find((t) => t.parentId === null)!.title).toBe('Утро')
    expect(changed.find((t) => t.parentId === null)!.title).toBe('Другое')
  })
})
