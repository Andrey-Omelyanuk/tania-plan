import type { LocalDate } from './dates'

export const DAY_MOODS = ['LOVE', 'JOY', 'SAD', 'FIRE'] as const
export type DayMood = (typeof DAY_MOODS)[number]

export interface DayMoodEntry {
  readonly date: LocalDate
  readonly mood: DayMood
}

export const DAY_MOOD_EMOJI: Record<DayMood, string> = {
  LOVE: '❤️',
  JOY: '😊',
  SAD: '😢',
  FIRE: '🔥',
}

export const DAY_MOOD_LABEL: Record<DayMood, string> = {
  LOVE: 'Сердце',
  JOY: 'Радость',
  SAD: 'Грусть',
  FIRE: 'Огонь',
}
