package com.taniaplan.domain

import kotlinx.datetime.LocalDate

sealed interface CompletionOutcome {
    data class Completed(
        val tasks: List<Task>,
        val entries: List<TimeEntry>,
    ) : CompletionOutcome

    data object NeedsManualTime : CompletionOutcome

    data class Rejected(val reason: String) : CompletionOutcome
}

object CompletionEngine {
    fun complete(
        taskId: String,
        tasks: List<Task>,
        entries: List<TimeEntry>,
        manualMinutes: Int?,
        today: LocalDate,
        entryId: String,
    ): CompletionOutcome {
        val task = tasks.firstOrNull { it.id == taskId }
            ?: return CompletionOutcome.Rejected("Задача не найдена")
        if (task.completed) return CompletionOutcome.Completed(tasks, entries)

        val hasTrackedTime = entries.any { it.taskId == taskId && it.minutes > 0 }
        if (!hasTrackedTime && manualMinutes == null) return CompletionOutcome.NeedsManualTime
        if (!hasTrackedTime && manualMinutes != null && manualMinutes <= 0) {
            return CompletionOutcome.Rejected("Укажите затраченное время")
        }

        val newEntry = if (manualMinutes != null && manualMinutes > 0) {
            TimeEntry(
                id = entryId,
                taskId = taskId,
                minutes = manualMinutes,
                date = task.scheduledDate ?: today,
                source = TimeSource.MANUAL,
            )
        } else {
            null
        }
        val updatedTasks = tasks.map {
            if (it.id == taskId) it.copy(completed = true, notDone = false) else it
        }
        return CompletionOutcome.Completed(
            tasks = updatedTasks,
            entries = if (newEntry == null) entries else entries + newEntry,
        )
    }

    fun markNotDone(taskId: String, tasks: List<Task>): List<Task> =
        tasks.map {
            if (it.id == taskId) it.copy(notDone = true, completed = false) else it
        }
}
