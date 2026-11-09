package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals

class StatisticsTest {
    private val monday = LocalDate(2026, 11, 9)

    private fun task(
        id: String,
        date: LocalDate,
        duration: Int = 60,
        importance: Importance = Importance.NORMAL,
        notDone: Boolean = false,
    ): Task = scheduleTask(
        Task(id = id, title = id, importance = importance, notDone = notDone),
        date,
        minuteOfDay(9, 0),
        duration,
    )

    private fun entry(id: String, taskId: String, date: LocalDate, minutes: Int): TimeEntry =
        TimeEntry(id, taskId, minutes, date, TimeSource.TRACKING)

    @Test
    fun `статистика показывает сумму баллов за день, неделю, месяц и год`() {
        val task = task("t", monday, importance = Importance.NORMAL)
        val entries = listOf(entry("e", "t", monday, 10))

        assertEquals(10.0, StatisticsEngine.forPeriod(listOf(task), entries, PeriodType.DAY, monday).points)
        assertEquals(10.0, StatisticsEngine.forPeriod(listOf(task), entries, PeriodType.WEEK, monday).points)
        assertEquals(10.0, StatisticsEngine.forPeriod(listOf(task), entries, PeriodType.MONTH, monday).points)
        assertEquals(10.0, StatisticsEngine.forPeriod(listOf(task), entries, PeriodType.YEAR, monday).points)
    }

    @Test
    fun `статистика показывает плановое и фактическое время за день, неделю, месяц и год`() {
        val dayTask = task("day", monday, duration = 60)
        val weekTask = task("week", LocalDate(2026, 11, 10), duration = 120)
        val monthTask = task("month", LocalDate(2026, 11, 20), duration = 180)
        val yearTask = task("year", LocalDate(2026, 1, 15), duration = 240)
        val tasks = listOf(dayTask, weekTask, monthTask, yearTask)
        val entries = listOf(
            entry("e1", "day", monday, 30),
            entry("e2", "week", LocalDate(2026, 11, 10), 60),
            entry("e3", "month", LocalDate(2026, 11, 20), 90),
            entry("e4", "year", LocalDate(2026, 1, 15), 120),
        )

        val day = StatisticsEngine.forPeriod(tasks, entries, PeriodType.DAY, monday)
        val week = StatisticsEngine.forPeriod(tasks, entries, PeriodType.WEEK, monday)
        val month = StatisticsEngine.forPeriod(tasks, entries, PeriodType.MONTH, monday)
        val year = StatisticsEngine.forPeriod(tasks, entries, PeriodType.YEAR, monday)

        assertEquals(60 to 30, day.plannedMinutes to day.actualMinutes)
        assertEquals(180 to 90, week.plannedMinutes to week.actualMinutes)
        assertEquals(360 to 180, month.plannedMinutes to month.actualMinutes)
        assertEquals(600 to 300, year.plannedMinutes to year.actualMinutes)
    }

    @Test
    fun `в карточке задачи видны плановая длительность и фактически отработанное время`() {
        val task = task("t", monday, duration = 60)
        val entries = listOf(entry("e", "t", monday, 30))

        assertEquals(60, task.durationMinutes)
        assertEquals(30, PointsEngine.actualMinutes(entries, "t"))
    }
}
