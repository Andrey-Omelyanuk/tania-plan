import { describe, expect, test } from 'vitest'
import {
  DayScheduleSettings,
  DEFAULT_SETTINGS,
  localDate,
  makeTask,
  minuteOfDay,
  ProgressCalculator,
  type DayOverride,
  type PlannerSettings,
} from './index'

describe('SettingsTest', () => {
  const date = localDate(2026, 11, 9)
  const nextDate = localDate(2026, 11, 10)

  test('в настройках задаются время подъёма и отбоя', () => {
    const settings: PlannerSettings = {
      ...DEFAULT_SETTINGS,
      wakeMinute: minuteOfDay(6, 30),
      sleepMinute: minuteOfDay(22, 45),
    }

    expect(DayScheduleSettings.wakeMinute(date, settings, [])).toBe(minuteOfDay(6, 30))
    expect(DayScheduleSettings.sleepMinute(date, settings, [])).toBe(minuteOfDay(22, 45))
  })

  test('для отдельного дня время подъёма и отбоя можно переопределить', () => {
    const settings: PlannerSettings = {
      ...DEFAULT_SETTINGS,
      wakeMinute: minuteOfDay(7, 0),
      sleepMinute: minuteOfDay(23, 0),
    }
    const overrides: DayOverride[] = [
      {
        date,
        wakeMinute: minuteOfDay(5, 0),
        sleepMinute: minuteOfDay(21, 30),
      },
    ]

    expect(DayScheduleSettings.wakeMinute(date, settings, overrides)).toBe(minuteOfDay(5, 0))
    expect(DayScheduleSettings.sleepMinute(date, settings, overrides)).toBe(minuteOfDay(21, 30))
    expect(DayScheduleSettings.wakeMinute(nextDate, settings, overrides)).toBe(minuteOfDay(7, 0))
    expect(DayScheduleSettings.sleepMinute(nextDate, settings, overrides)).toBe(minuteOfDay(23, 0))
  })

  test('в настройках можно переключить расчёт процента на отработанное время', () => {
    const task = makeTask({ id: 't', title: 'Задача', durationMinutes: 60 })
    const settings: PlannerSettings = { ...DEFAULT_SETTINGS, progressMode: 'BY_TIME' }
    const calculator = new ProgressCalculator([task], settings.progressMode, () => 30)

    expect(settings.progressMode).toBe('BY_TIME')
    expect(calculator.percent('t')).toBe(50)
  })

  test('тему можно переключить между светлой, тёмной и системной', () => {
    const settings: PlannerSettings = { ...DEFAULT_SETTINGS }

    expect(settings.themeMode).toBe('SYSTEM')
    expect({ ...settings, themeMode: 'LIGHT' }.themeMode).toBe('LIGHT')
    expect({ ...settings, themeMode: 'DARK' }.themeMode).toBe('DARK')
  })
})
