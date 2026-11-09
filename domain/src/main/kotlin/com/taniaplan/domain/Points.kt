package com.taniaplan.domain

object PointsEngine {
    fun pointsFor(minutes: Int, importance: Importance): Double =
        minutes.coerceAtLeast(0) * importance.coefficient

    fun pointsFor(entry: TimeEntry, task: Task): Double =
        if (task.notDone) 0.0 else pointsFor(entry.minutes, task.importance)

    fun actualMinutes(entries: List<TimeEntry>, taskId: String): Int =
        entries.filter { it.taskId == taskId }.sumOf { it.minutes }
}
