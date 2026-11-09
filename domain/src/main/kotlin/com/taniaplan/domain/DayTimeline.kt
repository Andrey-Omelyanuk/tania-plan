package com.taniaplan.domain

import kotlinx.datetime.LocalDate

data class TimelineTask(
    val task: Task,
    val startMinute: Int,
    val durationMinutes: Int,
    val lane: Int,
)

data class DayTimeline(
    val date: LocalDate,
    val wakeMinute: Int,
    val sleepMinute: Int,
    val tasks: List<TimelineTask>,
) {
    val visibleMinutes: IntRange
        get() = wakeMinute until sleepMinute

    val laneCount: Int
        get() = (tasks.maxOfOrNull { it.lane } ?: 0) + 1

    companion object {
        fun build(
            date: LocalDate,
            wakeMinute: Int,
            sleepMinute: Int,
            tasks: List<Task>,
        ): DayTimeline {
            val scheduled = tasks
                .filter {
                    it.scheduledDate == date &&
                        it.startMinute != null &&
                        it.durationMinutes > 0 &&
                        it.startMinute < sleepMinute &&
                        it.startMinute + it.durationMinutes > wakeMinute
                }
                .sortedWith(compareBy({ it.startMinute }, { it.durationMinutes }))

            val laneEnds = mutableListOf<Int>()
            val timelineTasks = scheduled.map { task ->
                val start = task.startMinute ?: 0
                val end = start + task.durationMinutes
                var lane = laneEnds.indexOfFirst { it <= start }
                if (lane == -1) {
                    lane = laneEnds.size
                    laneEnds.add(end)
                } else {
                    laneEnds[lane] = end
                }
                TimelineTask(
                    task = task,
                    startMinute = start,
                    durationMinutes = task.durationMinutes,
                    lane = lane,
                )
            }
            return DayTimeline(date, wakeMinute, sleepMinute, timelineTasks)
        }
    }
}

fun moveTask(
    tasks: List<Task>,
    taskId: String,
    newStartMinute: Int,
): List<Task> = tasks.map {
    if (it.id == taskId) {
        it.copy(startMinute = newStartMinute.coerceIn(0, MINUTES_PER_DAY - 1))
    } else {
        it
    }
}
