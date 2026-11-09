package com.taniaplan.domain

import kotlinx.datetime.Instant
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime

data class WidgetTask(
    val taskId: String,
    val title: String,
    val startMinute: Int,
    val endMinute: Int,
)

data class WidgetTracking(
    val sessionId: String,
    val taskId: String,
    val title: String,
    val elapsedMinutes: Int,
)

data class WidgetNowState(
    val currentTasks: List<WidgetTask> = emptyList(),
    val trackings: List<WidgetTracking> = emptyList(),
)

object WidgetStateBuilder {
    fun build(
        tasks: List<Task>,
        sessions: List<TrackingSession>,
        nowMillis: Long,
        timeZone: TimeZone,
    ): WidgetNowState {
        val now = Instant.fromEpochMilliseconds(nowMillis).toLocalDateTime(timeZone)
        val today = now.date
        val nowMinute = now.hour * 60 + now.minute

        val currentTasks = tasks
            .filter { task ->
                task.scheduledDate == today &&
                    task.startMinute != null &&
                    task.durationMinutes > 0 &&
                    !task.completed &&
                    !task.notDone &&
                    nowMinute >= task.startMinute &&
                    nowMinute < task.startMinute + task.durationMinutes
            }
            .sortedBy { it.startMinute }
            .map { task ->
                val start = task.startMinute ?: 0
                WidgetTask(
                    taskId = task.id,
                    title = task.title,
                    startMinute = start,
                    endMinute = start + task.durationMinutes,
                )
            }

        val byId = tasks.associateBy { it.id }
        val trackings = sessions
            .filter { it.isActive }
            .sortedBy { it.startedAtMillis }
            .mapNotNull { session ->
                val task = byId[session.taskId] ?: return@mapNotNull null
                WidgetTracking(
                    sessionId = session.id,
                    taskId = task.id,
                    title = task.title,
                    elapsedMinutes = TrackingEngine.elapsedMinutes(session, nowMillis),
                )
            }

        return WidgetNowState(currentTasks = currentTasks, trackings = trackings)
    }
}
