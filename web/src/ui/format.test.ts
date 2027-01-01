import { describe, expect, test } from 'vitest'
import {
  formatDeadline,
  formatMinutes,
  formatRemaining,
  periodLabel,
  taskAccentColor,
} from './format'

const TODAY = '2026-12-05'

describe('Подпись даты', () => {
  test('дата дня текущего года показывается без года', () => {
    expect(periodLabel('2026-12-05', 'DAY', TODAY)).toBe('5 декабря, суббота')
  })

  test('дата дня из другого года показывается с годом', () => {
    expect(periodLabel('2025-12-05', 'DAY', TODAY)).toBe('5 декабря 2025, пятница')
  })

  test('неделя текущего года показывается без года', () => {
    expect(periodLabel('2026-12-05', 'WEEK', TODAY)).toBe('30 ноября – 6 декабря')
  })

  test('неделя из другого года показывается с годом', () => {
    expect(periodLabel('2025-12-10', 'WEEK', TODAY)).toBe('8–14 декабря 2025')
  })

  test('неделя на стыке лет показывается коротко без годов', () => {
    expect(periodLabel('2026-12-30', 'WEEK', TODAY)).toBe('28 декабря – 3 января')
  })

  test('обычные задачи получают разные светлые пастельные цвета', () => {
    const first = taskAccentColor({ id: 'task-a', importance: 'NORMAL' })
    const second = taskAccentColor({ id: 'task-b', importance: 'NORMAL' })

    expect(first).toMatch(/^hsl\(/)
    expect(first).not.toBe(second)
    expect(taskAccentColor({ id: 'task-a', importance: 'NORMAL' })).toBe(first)
  })

  test('важная, неважная и ЗОЖ задачи имеют заданные цвета', () => {
    expect(taskAccentColor({ id: 'a', importance: 'IMPORTANT' })).toBe('var(--important)')
    expect(taskAccentColor({ id: 'a', importance: 'UNIMPORTANT' })).toBe('var(--unimportant)')
    expect(taskAccentColor({ id: 'a', importance: 'HEALTH' })).toBe('var(--health)')
  })

  test('время везде показывается в едином формате', () => {
    expect(formatMinutes(0)).toBe('0м')
    expect(formatMinutes(25)).toBe('25м')
    expect(formatMinutes(60)).toBe('1ч')
    expect(formatMinutes(835)).toBe('13ч 55м')
    expect(formatMinutes(479)).toBe('7ч 59м')
  })

  test('дедлайн задачи читается по-человечески', () => {
    expect(formatDeadline('2026-12-05', TODAY)).toBe('Дедлайн: сегодня')
    expect(formatDeadline('2026-12-06', TODAY)).toBe('Дедлайн: завтра')
    expect(formatDeadline('2026-12-08', TODAY)).toBe('Дедлайн: через 3 дня')
    expect(formatDeadline('2026-12-20', TODAY)).toBe('Дедлайн: 20 декабря')
    expect(formatDeadline('2026-12-03', TODAY)).toBe('Просрочено: 3 декабря')
    expect(formatRemaining('2026-12-05', TODAY)).toBe('Осталось: 0 дней')
  })
})
