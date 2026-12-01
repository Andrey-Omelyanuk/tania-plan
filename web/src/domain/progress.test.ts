import { describe, expect, test } from 'vitest'
import { DEFAULT_SETTINGS, makeTask, ProgressCalculator } from './index'

describe('ProgressTest', () => {
  const defaultMode = DEFAULT_SETTINGS.progressMode

  test('по умолчанию процент задачи считается по выполненным задачам', () => {
    const leaf = makeTask({ id: 'leaf', title: 'Лист', completed: true })
    const calculator = new ProgressCalculator([leaf], defaultMode)

    expect(defaultMode).toBe('BY_COMPLETION')
    expect(calculator.percent('leaf')).toBe(100)
  })

  test('при расчёте по выполненным процент листовой задачи равен 0 или 100', () => {
    const open = makeTask({ id: 'open', title: 'Открытая' })
    const done = makeTask({ id: 'done', title: 'Закрытая', completed: true })
    const calculator = new ProgressCalculator([open, done], 'BY_COMPLETION')

    expect(calculator.percent('open')).toBe(0)
    expect(calculator.percent('done')).toBe(100)
  })

  test('при расчёте по выполненным процент родителя равен доле выполненных листовых подзадач', () => {
    const parent = makeTask({ id: 'p', title: 'Родитель' })
    const a = makeTask({ id: 'a', parentId: 'p', title: 'A', completed: true })
    const b = makeTask({ id: 'b', parentId: 'p', title: 'B' })
    const c = makeTask({ id: 'c', parentId: 'p', title: 'C', completed: true })
    const d = makeTask({ id: 'd', parentId: 'p', title: 'D' })

    const calculator = new ProgressCalculator([parent, a, b, c, d], 'BY_COMPLETION')

    expect(calculator.percent('p')).toBe(50)
  })

  test('при расчёте по времени процент листовой задачи равен отношению отработанного времени к плановому, но не больше 100', () => {
    const task = makeTask({ id: 't', title: 'Задача', durationMinutes: 60 })
    const calculator = new ProgressCalculator([task], 'BY_TIME', () => 30)
    const over = new ProgressCalculator([task], 'BY_TIME', () => 90)

    expect(calculator.percent('t')).toBe(50)
    expect(over.percent('t')).toBe(100)
  })

  test('при расчёте по времени процент родителя считается по времени его подзадач', () => {
    const parent = makeTask({ id: 'p', title: 'Родитель' })
    const a = makeTask({ id: 'a', parentId: 'p', title: 'A', durationMinutes: 30 })
    const b = makeTask({ id: 'b', parentId: 'p', title: 'B', durationMinutes: 30 })

    const calculator = new ProgressCalculator([parent, a, b], 'BY_TIME', (id) =>
      id === 'a' ? 15 : 15,
    )

    expect(calculator.percent('p')).toBe(50)
  })

  test('отметка выполнено делает процент задачи равным 100', () => {
    const task = makeTask({ id: 't', title: 'Задача', durationMinutes: 60, completed: true })
    const calculator = new ProgressCalculator([task], 'BY_TIME', () => 0)

    expect(calculator.percent('t')).toBe(100)
  })

  test('процент родителя пересчитывается сразу после изменения подзадачи', () => {
    const parent = makeTask({ id: 'p', title: 'Родитель' })
    const child = makeTask({ id: 'c', parentId: 'p', title: 'Ребёнок' })
    const before = new ProgressCalculator([parent, child], 'BY_COMPLETION')
    const after = new ProgressCalculator([parent, { ...child, completed: true }], 'BY_COMPLETION')

    expect(before.percent('p')).toBe(0)
    expect(after.percent('p')).toBe(100)
  })
})
