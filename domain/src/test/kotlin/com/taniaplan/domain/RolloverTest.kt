package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class RolloverTest {
    private val date = LocalDate(2026, 11, 9)
    private val nextDate = LocalDate(2026, 11, 10)

    @Test
    fun `незавершённая задача дня переносится на следующий день с пометкой «перенесена»`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача"),
            date,
            minuteOfDay(9, 0),
            60,
        )

        val result = RolloverEngine.rollOver(listOf(task), date, nextDate)
        val moved = result.tasks.single()

        assertEquals(nextDate, moved.scheduledDate)
        assertTrue(moved.rolledOver)
        assertEquals(setOf("t"), result.movedTaskIds)
    }

    @Test
    fun `перенесённую задачу можно отметить как «не выполнена»`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача"),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val moved = RolloverEngine.rollOver(listOf(task), date, nextDate).tasks

        val marked = CompletionEngine.markNotDone("t", moved).single()

        assertTrue(marked.notDone)
        assertEquals(false, marked.completed)
    }

    @Test
    fun `отмеченная как «не выполнена» задача больше не переносится`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача", notDone = true),
            date,
            minuteOfDay(9, 0),
            60,
        )

        val result = RolloverEngine.rollOver(listOf(task), date, nextDate)

        assertEquals(date, result.tasks.single().scheduledDate)
        assertTrue(result.movedTaskIds.isEmpty())
    }

    @Test
    fun `выполнение перенесённой задачи начисляет баллы без штрафа`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача", importance = Importance.IMPORTANT),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val moved = RolloverEngine.rollOver(listOf(task), date, nextDate).tasks.single()
        val outcome = CompletionEngine.complete(
            taskId = "t",
            tasks = listOf(moved),
            entries = emptyList(),
            manualMinutes = 30,
            today = nextDate,
            entryId = "e",
        )
        val completed = outcome as CompletionOutcome.Completed

        val stats = StatisticsEngine.forPeriod(
            completed.tasks,
            completed.entries,
            PeriodType.DAY,
            nextDate,
        )

        assertEquals(60.0, stats.points)
    }

    @Test
    fun `отметка «не выполнена» баллов не начисляет`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача", importance = Importance.IMPORTANT),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val marked = CompletionEngine.markNotDone("t", listOf(task))
        val entry = TimeEntry("e", "t", 30, date, TimeSource.TRACKING)

        val stats = StatisticsEngine.forPeriod(marked, listOf(entry), PeriodType.DAY, date)

        assertEquals(0.0, stats.points)
    }
}
