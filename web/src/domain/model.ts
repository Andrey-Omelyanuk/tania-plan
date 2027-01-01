import type { LocalDate } from './dates'

export const MINUTES_PER_DAY = 24 * 60

export type Importance = 'IMPORTANT' | 'NORMAL' | 'UNIMPORTANT' | 'HEALTH'
export const IMPORTANCES: readonly Importance[] = ['IMPORTANT', 'NORMAL', 'UNIMPORTANT', 'HEALTH']

export const IMPORTANCE_COEFFICIENT: Record<Importance, number> = {
  IMPORTANT: 2,
  NORMAL: 1,
  UNIMPORTANT: 0.5,
  HEALTH: 1,
}

export type Horizon = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'
export const HORIZONS: readonly Horizon[] = ['DAY', 'WEEK', 'MONTH', 'YEAR']

export type ProgressMode = 'BY_COMPLETION' | 'BY_TIME'
export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK'

export type DayView = 'VERTICAL' | 'HORIZONTAL' | 'CLOCK'
export const DAY_VIEWS: readonly DayView[] = ['VERTICAL', 'HORIZONTAL', 'CLOCK']

export interface Task {
  readonly id: string
  readonly parentId: string | null
  readonly title: string
  readonly importance: Importance
  readonly horizon: Horizon
  readonly dueDate: LocalDate | null
  readonly scheduledDate: LocalDate | null
  readonly startMinute: number | null
  readonly durationMinutes: number
  readonly completed: boolean
  readonly notDone: boolean
  readonly rolledOver: boolean
  readonly createdAtMillis: number
  /** Manual time entry created by completing this task; removed when completion is undone. */
  readonly completionEntryId: string | null
}

export type NewTask = Pick<Task, 'id' | 'title'> & Partial<Task>

export function makeTask(fields: NewTask): Task {
  return {
    parentId: null,
    importance: 'NORMAL',
    horizon: 'DAY',
    dueDate: null,
    scheduledDate: null,
    startMinute: null,
    durationMinutes: 0,
    completed: false,
    notDone: false,
    rolledOver: false,
    createdAtMillis: 0,
    completionEntryId: null,
    ...fields,
  }
}

export function isScheduled(task: Task): boolean {
  return task.scheduledDate !== null && task.startMinute !== null && task.durationMinutes > 0
}

export function endMinute(task: Task): number | null {
  return task.startMinute === null ? null : task.startMinute + task.durationMinutes
}

export type TimeSource = 'TRACKING' | 'MANUAL'

export interface TimeEntry {
  readonly id: string
  readonly taskId: string
  readonly minutes: number
  readonly date: LocalDate
  readonly source: TimeSource
}

export function scheduleTask(
  task: Task,
  date: LocalDate,
  startMinute: number,
  durationMinutes: number,
): Task {
  if (!(startMinute >= 0 && startMinute < MINUTES_PER_DAY)) {
    throw new Error('Начало задачи должно быть внутри суток')
  }
  if (!(durationMinutes > 0)) throw new Error('Длительность должна быть больше нуля')
  if (startMinute + durationMinutes > MINUTES_PER_DAY) {
    throw new Error('Задача не должна выходить за сутки')
  }
  return { ...task, scheduledDate: date, startMinute, durationMinutes }
}

export function minuteOfDay(hour: number, minute: number): number {
  if (!(hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59)) {
    throw new Error('Некорректное время')
  }
  return hour * 60 + minute
}

export function formatMinuteOfDay(minute: number): string {
  const safe = Math.min(Math.max(minute, 0), MINUTES_PER_DAY - 1)
  const h = Math.floor(safe / 60)
  const m = safe % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
