package com.taniaplan.domain

import kotlinx.datetime.LocalDate

const val MINUTES_PER_DAY = 24 * 60

enum class Importance(val coefficient: Double) {
    IMPORTANT(2.0),
    NORMAL(1.0),
    UNIMPORTANT(0.5),
}

enum class Horizon {
    DAY,
    WEEK,
    MONTH,
    YEAR,
}

enum class ProgressMode {
    BY_COMPLETION,
    BY_TIME,
}

enum class ThemeMode {
    SYSTEM,
    LIGHT,
    DARK,
}

data class Task(
    val id: String,
    val parentId: String? = null,
    val title: String,
    val importance: Importance = Importance.NORMAL,
    val horizon: Horizon = Horizon.DAY,
    val dueDate: LocalDate? = null,
    val scheduledDate: LocalDate? = null,
    val startMinute: Int? = null,
    val durationMinutes: Int = 0,
    val completed: Boolean = false,
    val notDone: Boolean = false,
    val rolledOver: Boolean = false,
    val createdAtMillis: Long = 0L,
) {
    val isScheduled: Boolean
        get() = scheduledDate != null && startMinute != null && durationMinutes > 0

    val endMinute: Int?
        get() = startMinute?.let { it + durationMinutes }
}

enum class TimeSource {
    TRACKING,
    MANUAL,
}

data class TimeEntry(
    val id: String,
    val taskId: String,
    val minutes: Int,
    val date: LocalDate,
    val source: TimeSource,
)

fun scheduleTask(
    task: Task,
    date: LocalDate,
    startMinute: Int,
    durationMinutes: Int,
): Task {
    require(startMinute in 0 until MINUTES_PER_DAY) { "Начало задачи должно быть внутри суток" }
    require(durationMinutes > 0) { "Длительность должна быть больше нуля" }
    require(startMinute + durationMinutes <= MINUTES_PER_DAY) { "Задача не должна выходить за сутки" }
    return task.copy(
        scheduledDate = date,
        startMinute = startMinute,
        durationMinutes = durationMinutes,
    )
}

fun minuteOfDay(hour: Int, minute: Int): Int {
    require(hour in 0..23 && minute in 0..59) { "Некорректное время" }
    return hour * 60 + minute
}

fun formatMinuteOfDay(minute: Int): String {
    val safe = minute.coerceIn(0, MINUTES_PER_DAY - 1)
    return "%02d:%02d".format(safe / 60, safe % 60)
}
