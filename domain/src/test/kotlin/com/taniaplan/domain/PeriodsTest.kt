package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertTrue

class PeriodsTest {
    private val monday = LocalDate(2026, 11, 9)

    @Test
    fun `задача видна в представлении своего горизонта`() {
        val weekTask = Task(
            id = "week",
            title = "Сделать отчёт",
            horizon = Horizon.WEEK,
            dueDate = LocalDate(2026, 11, 11),
        )
        val dayTask = Task(
            id = "day",
            title = "Позвонить",
            horizon = Horizon.DAY,
            dueDate = monday,
        )

        val weekView = Periods.tasksForHorizon(listOf(weekTask, dayTask), Horizon.WEEK, monday)

        assertTrue(weekView.map { it.id } == listOf("week"))
    }

    @Test
    fun `задача недели, месяца или года появляется в дневной сетке, только когда запланирована на конкретный день`() {
        val task = Task(
            id = "week",
            title = "Сделать отчёт",
            horizon = Horizon.WEEK,
            dueDate = LocalDate(2026, 11, 11),
        )

        assertTrue(Periods.tasksScheduledOn(listOf(task), monday).isEmpty())

        val scheduled = scheduleTask(task, monday, minuteOfDay(10, 0), 60)
        val timeline = DayTimeline.build(
            monday,
            minuteOfDay(7, 0),
            minuteOfDay(23, 0),
            listOf(scheduled),
        )

        assertTrue(timeline.tasks.map { it.task.id } == listOf("week"))
    }
}
