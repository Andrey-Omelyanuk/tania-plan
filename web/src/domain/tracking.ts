import { dateOf, toLocalDateTime, type LocalDate, type TimeZone } from './dates'
import { endMinute, type Task, type TimeEntry } from './model'

export interface TrackingSession {
  readonly id: string
  readonly taskId: string
  readonly startedAtMillis: number
  readonly endedAtMillis: number | null
}

export function isActive(session: TrackingSession): boolean {
  return session.endedAtMillis === null
}

export interface StopTrackingResult {
  sessions: TrackingSession[]
  entry: TimeEntry | null
}

export const TrackingEngine = {
  start(args: {
    sessions: readonly TrackingSession[]
    taskId: string
    nowMillis: number
    id: string
  }): TrackingSession[] {
    const { sessions, taskId, nowMillis, id } = args
    if (sessions.some((s) => s.taskId === taskId && isActive(s))) return [...sessions]
    return [...sessions, { id, taskId, startedAtMillis: nowMillis, endedAtMillis: null }]
  },

  stop(args: {
    sessions: readonly TrackingSession[]
    sessionId: string
    nowMillis: number
    timeZone: TimeZone
    entryId: string
  }): StopTrackingResult {
    const { sessions, sessionId, nowMillis, timeZone, entryId } = args
    const session = sessions.find((s) => s.id === sessionId && isActive(s))
    if (!session) return { sessions: [...sessions], entry: null }

    const endedAt = Math.max(nowMillis, session.startedAtMillis)
    const minutes = TrackingEngine.elapsedMinutes(session, endedAt)
    const updated = sessions.map((s) => (s.id === sessionId ? { ...s, endedAtMillis: endedAt } : s))
    const entry: TimeEntry | null =
      minutes > 0
        ? {
            id: entryId,
            taskId: session.taskId,
            minutes,
            date: TrackingEngine.dateOf(session.startedAtMillis, timeZone),
            source: 'TRACKING',
          }
        : null
    return { sessions: updated, entry }
  },

  elapsedMinutes(session: TrackingSession, nowMillis: number): number {
    return Math.floor(Math.max(nowMillis - session.startedAtMillis, 0) / 60_000)
  },

  overtimeMinutes(
    session: TrackingSession,
    task: Task,
    nowMillis: number,
    timeZone: TimeZone,
  ): number {
    const plannedEnd = endMinute(task)
    const scheduledDate = task.scheduledDate
    if (plannedEnd === null || scheduledDate === null) return 0

    const started = toLocalDateTime(session.startedAtMillis, timeZone)
    if (started.date !== scheduledDate) return 0

    const until = session.endedAtMillis ?? nowMillis
    const now = toLocalDateTime(until, timeZone)
    if (now.date > scheduledDate) return TrackingEngine.elapsedMinutes(session, until)
    if (now.date < scheduledDate) return 0

    const startedMinute = started.hour * 60 + started.minute
    if (startedMinute >= plannedEnd) return TrackingEngine.elapsedMinutes(session, until)
    const nowMinute = now.hour * 60 + now.minute
    return Math.max(nowMinute - plannedEnd, 0)
  },

  dateOf(epochMillis: number, timeZone: TimeZone): LocalDate {
    return dateOf(epochMillis, timeZone)
  },
}
