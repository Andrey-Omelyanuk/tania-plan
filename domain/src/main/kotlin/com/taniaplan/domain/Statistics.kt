package com.taniaplan.domain

data class PeriodStatistics(
    val points: Double,
    val plannedMinutes: Int,
    val actualMinutes: Int,
    val completedTasks: Int,
    val totalTasks: Int,
)

object StatisticsEngine {
    fun forPeriod(
        tasks: List<Task>,
        entries: List<TimeEntry>,
        period: PeriodType,
        anchor: kotlinx.datetime.LocalDate,
    ): PeriodStatistics {
        val range = Periods.range(period, anchor)
        val tree = TaskTree(tasks)
        val byId = tasks.associateBy { it.id }

        val periodTasks = tasks.filter { task ->
            task.scheduledDate?.let { it in range } == true ||
                task.dueDate?.let { it in range } == true
        }
        val leaves = periodTasks.filter { tree.childrenOf(it.id).isEmpty() }
        val planned = leaves.sumOf { it.durationMinutes }

        val countedEntries = entries.filter { entry ->
            entry.date in range && byId[entry.taskId]?.notDone != true
        }
        val actual = countedEntries.sumOf { it.minutes }
        val points = countedEntries.sumOf { entry ->
            byId[entry.taskId]?.let { PointsEngine.pointsFor(entry, it) } ?: 0.0
        }

        return PeriodStatistics(
            points = points,
            plannedMinutes = planned,
            actualMinutes = actual,
            completedTasks = leaves.count { it.completed },
            totalTasks = leaves.size,
        )
    }
}
