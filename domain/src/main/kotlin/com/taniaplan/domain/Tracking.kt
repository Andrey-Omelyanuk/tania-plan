package com.taniaplan.domain

import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime

data class TrackingSession(
    val id: String,
    val taskId: String,
    val startedAtMillis: Long,
    val endedAtMillis: Long? = null,
) {
    val isActive: Boolean
        get() = endedAtMillis == null
}

data class StopTrackingResult(
    val sessions: List<TrackingSession>,
    val entry: TimeEntry?,
)

object TrackingEngine {
    fun start(
        sessions: List<TrackingSession>,
        taskId: String,
        nowMillis: Long,
        id: String,
    ): List<TrackingSession> {
        if (sessions.any { it.taskId == taskId && it.isActive }) return sessions
        return sessions + TrackingSession(id = id, taskId = taskId, startedAtMillis = nowMillis)
    }

    fun stop(
        sessions: List<TrackingSession>,
        sessionId: String,
        nowMillis: Long,
        timeZone: TimeZone,
        entryId: String,
    ): StopTrackingResult {
        val session = sessions.firstOrNull { it.id == sessionId && it.isActive }
            ?: return StopTrackingResult(sessions, null)
        val endedAt = maxOf(nowMillis, session.startedAtMillis)
        val minutes = elapsedMinutes(session, endedAt)
        val updated = sessions.map {
            if (it.id == sessionId) it.copy(endedAtMillis = endedAt) else it
        }
        val entry = if (minutes > 0) {
            TimeEntry(
                id = entryId,
                taskId = session.taskId,
                minutes = minutes,
                date = dateOf(session.startedAtMillis, timeZone),
                source = TimeSource.TRACKING,
            )
        } else {
            null
        }
        return StopTrackingResult(updated, entry)
    }

    fun elapsedMinutes(session: TrackingSession, nowMillis: Long): Int =
        ((nowMillis - session.startedAtMillis).coerceAtLeast(0L) / 60_000L).toInt()

    fun overtimeMinutes(
        session: TrackingSession,
        task: Task,
        nowMillis: Long,
        timeZone: TimeZone,
    ): Int {
        val plannedEnd = task.endMinute ?: return 0
        val scheduledDate = task.scheduledDate ?: return 0
        val started = Instant.fromEpochMilliseconds(session.startedAtMillis).toLocalDateTime(timeZone)
        if (started.date != scheduledDate) return 0

        val now = Instant.fromEpochMilliseconds(session.endedAtMillis ?: nowMillis).toLocalDateTime(timeZone)
        if (now.date > scheduledDate) {
            return elapsedMinutes(session, session.endedAtMillis ?: nowMillis)
        }
        if (now.date < scheduledDate) return 0

        val startedMinute = started.hour * 60 + started.minute
        if (startedMinute >= plannedEnd) {
            return elapsedMinutes(session, session.endedAtMillis ?: nowMillis)
        }
        val nowMinute = now.hour * 60 + now.minute
        return (nowMinute - plannedEnd).coerceAtLeast(0)
    }

    fun dateOf(epochMillis: Long, timeZone: TimeZone): LocalDate =
        Instant.fromEpochMilliseconds(epochMillis).toLocalDateTime(timeZone).date
}
