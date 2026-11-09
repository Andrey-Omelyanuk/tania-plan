package com.taniaplan.domain

import kotlinx.datetime.DatePeriod
import kotlinx.datetime.LocalDate
import kotlinx.datetime.plus

data class RolloverResult(
    val tasks: List<Task>,
    val movedTaskIds: Set<String>,
)

object RolloverEngine {
    fun rollOver(
        tasks: List<Task>,
        fromDate: LocalDate,
        toDate: LocalDate,
    ): RolloverResult {
        val moved = mutableSetOf<String>()
        val updated = tasks.map { task ->
            if (task.scheduledDate == fromDate && !task.completed && !task.notDone) {
                moved += task.id
                task.copy(scheduledDate = toDate, rolledOver = true)
            } else {
                task
            }
        }
        return RolloverResult(updated, moved)
    }

    fun rollOverTo(tasks: List<Task>, today: LocalDate): RolloverResult {
        val earliest = tasks.mapNotNull { it.scheduledDate }.minOrNull()
            ?: return RolloverResult(tasks, emptySet())
        if (earliest >= today) return RolloverResult(tasks, emptySet())

        var current = tasks
        val moved = mutableSetOf<String>()
        var date = earliest
        var guard = 0
        while (date < today && guard < 3_660) {
            val result = rollOver(current, date, date + DatePeriod(days = 1))
            current = result.tasks
            moved += result.movedTaskIds
            date = date + DatePeriod(days = 1)
            guard += 1
        }
        return RolloverResult(current, moved)
    }
}
