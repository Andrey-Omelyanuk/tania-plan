import { describe, expect, test } from 'vitest'
import { periodLabel } from './format'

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

  test('неделя на стыке лет показывает оба года', () => {
    expect(periodLabel('2026-12-30', 'WEEK', TODAY)).toBe('28 декабря 2026 – 3 января 2027')
  })
})
