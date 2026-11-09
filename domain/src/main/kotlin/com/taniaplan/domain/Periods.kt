package com.taniaplan.domain

import kotlinx.datetime.DatePeriod
import kotlinx.datetime.LocalDate
import kotlinx.datetime.Month
import kotlinx.datetime.isoDayNumber
import kotlinx.datetime.plus

enum class PeriodType {
    DAY,
    WEEK,
    MONTH,
    YEAR,
}

data class DateRange(
    val start: LocalDate,
    val endInclusive: LocalDate,
) {
    operator fun contains(date: LocalDate): Boolean = date >= start && date <= endInclusive
}

fun Horizon.toPeriodType(): PeriodType = when (this) {
    Horizon.DAY -> PeriodType.DAY
    Horizon.WEEK -> PeriodType.WEEK
    Horizon.MONTH -> PeriodType.MONTH
    Horizon.YEAR -> PeriodType.YEAR
}

object Periods {
    fun range(period: PeriodType, anchor: LocalDate): DateRange = when (period) {
        PeriodType.DAY -> DateRange(anchor, anchor)
        PeriodType.WEEK -> {
            val monday = anchor + DatePeriod(days = -(anchor.dayOfWeek.isoDayNumber - 1))
            DateRange(monday, monday + DatePeriod(days = 6))
        }

        PeriodType.MONTH -> {
            val start = LocalDate(anchor.year, anchor.month, 1)
            val end = start + DatePeriod(months = 1) + DatePeriod(days = -1)
            DateRange(start, end)
        }

        PeriodType.YEAR -> DateRange(
            LocalDate(anchor.year, Month.JANUARY, 1),
            LocalDate(anchor.year, Month.DECEMBER, 31),
        )
    }

    fun tasksForHorizon(
        tasks: List<Task>,
        horizon: Horizon,
        anchor: LocalDate,
    ): List<Task> {
        val range = range(horizon.toPeriodType(), anchor)
        return tasks.filter { task ->
            if (task.horizon != horizon) return@filter false
            when (horizon) {
                Horizon.DAY -> {
                    task.dueDate?.let { it in range } == true ||
                        task.scheduledDate?.let { it in range } == true
                }

                else -> task.dueDate?.let { it in range } == true
            }
        }
    }

    fun tasksScheduledOn(tasks: List<Task>, date: LocalDate): List<Task> =
        tasks.filter {
            it.scheduledDate == date && it.startMinute != null && it.durationMinutes > 0
        }

    fun tasksInPeriod(
        tasks: List<Task>,
        period: PeriodType,
        anchor: LocalDate,
    ): List<Task> {
        val range = range(period, anchor)
        return tasks.filter { task ->
            task.scheduledDate?.let { it in range } == true ||
                task.dueDate?.let { it in range } == true
        }
    }
}
