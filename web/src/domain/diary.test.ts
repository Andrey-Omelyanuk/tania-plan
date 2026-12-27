import { describe, expect, test } from 'vitest'
import { DiaryEngine, localDate, type DiaryEntry } from './index'

function entry(date: string, expenditure: number | null, intake: number | null, comment = ''): DiaryEntry {
  return { date: localDate(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))), expenditure, intake, comment }
}

describe('DiaryEngine', () => {
  test('дневник считает баланс как приход минус 1273 и расход', () => {
    expect(DiaryEngine.balance(entry('2026-11-09', 500, 2000))).toBe(227)
  })

  test('без прихода или расхода баланс не показывается', () => {
    expect(DiaryEngine.balance(entry('2026-11-09', null, null))).toBeNull()
    expect(DiaryEngine.balance(entry('2026-11-09', 500, null))).toBeNull()
    expect(DiaryEngine.balance(entry('2026-11-09', null, 2000))).toBeNull()
  })

  test('дневник суммирует общий баланс только по заполненным дням', () => {
    const entries = [
      entry('2026-11-09', 500, 2000),
      entry('2026-11-10', null, 1800),
      entry('2026-11-11', 200, 1500),
    ]
    expect(DiaryEngine.sumBalance(entries)).toBe(227 + 27)
    expect(DiaryEngine.sumBalance([entry('2026-11-10', 300, null)])).toBeNull()
  })

  test('дневник суммирует баланс за 7 дней', () => {
    const today = localDate(2026, 11, 15)
    const entries = [
      entry('2026-11-08', 0, 1273 + 10),
      entry('2026-11-09', 0, 1273 + 20),
      entry('2026-11-15', 0, 1273 + 30),
    ]
    expect(DiaryEngine.sumBalance(entries)).toBe(60)
    expect(DiaryEngine.weekBalance(entries, today)).toBe(50)
  })

  test('дневник суммирует баланс за выбранный период', () => {
    const today = localDate(2026, 11, 17)
    const entries = [
      entry('2026-11-09', 0, 1273 + 20),
      entry('2026-11-15', 0, 1273 + 30),
      entry('2026-11-17', 0, 1273 + 40),
    ]
    expect(DiaryEngine.periodBalance(entries, today, localDate(2026, 11, 9), localDate(2026, 11, 15))).toBe(50)
    expect(DiaryEngine.periodBalance(entries, today, null, null)).toBe(70)
  })

  test('дни дневника идут от сегодняшнего вниз', () => {
    const today = localDate(2026, 11, 11)
    const days = DiaryEngine.days([entry('2026-11-10', 500, 2000), entry('2026-11-08', 200, 1600)], today)

    expect(days.map((day) => day.date)).toEqual([
      '2026-11-11',
      '2026-11-10',
      '2026-11-09',
      '2026-11-08',
    ])
    expect(days[0]!.entry).toBeNull()
    expect(days[1]!.entry).not.toBeNull()
    expect(days[2]!.entry).toBeNull()
    expect(days[3]!.entry).not.toBeNull()
  })
})
