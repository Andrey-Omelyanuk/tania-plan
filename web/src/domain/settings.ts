import type { LocalDate } from './dates'
import type { DayView, ProgressMode, ThemeMode } from './model'

export interface PlannerSettings {
  readonly wakeMinute: number
  readonly sleepMinute: number
  readonly progressMode: ProgressMode
  readonly themeMode: ThemeMode
  readonly dayView: DayView
}

export const DEFAULT_SETTINGS: PlannerSettings = {
  wakeMinute: 7 * 60,
  sleepMinute: 23 * 60,
  progressMode: 'BY_COMPLETION',
  themeMode: 'SYSTEM',
  dayView: 'VERTICAL',
}

export interface DayOverride {
  readonly date: LocalDate
  readonly wakeMinute: number | null
  readonly sleepMinute: number | null
}

export const DayScheduleSettings = {
  wakeMinute(date: LocalDate, settings: PlannerSettings, overrides: readonly DayOverride[]): number {
    return overrides.find((o) => o.date === date)?.wakeMinute ?? settings.wakeMinute
  },

  sleepMinute(date: LocalDate, settings: PlannerSettings, overrides: readonly DayOverride[]): number {
    return overrides.find((o) => o.date === date)?.sleepMinute ?? settings.sleepMinute
  },
}
