package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CompletionTest {
    private val date = LocalDate(2026, 11, 9)

    @Test
    fun `если у задачи нет трекинга, при отметке «выполнено» приложение запрашивает затраченное время`() {
        val task = scheduleTask(Task(id = "t", title = "Задача"), date, minuteOfDay(9, 0), 60)

        val outcome = CompletionEngine.complete(
            taskId = "t",
            tasks = listOf(task),
            entries = emptyList(),
            manualMinutes = null,
            today = date,
            entryId = "e",
        )

        assertIs<CompletionOutcome.NeedsManualTime>(outcome)
    }

    @Test
    fun `без указания времени задача не отмечается выполненной`() {
        val task = scheduleTask(Task(id = "t", title = "Задача"), date, minuteOfDay(9, 0), 60)

        val outcome = CompletionEngine.complete(
            taskId = "t",
            tasks = listOf(task),
            entries = emptyList(),
            manualMinutes = 0,
            today = date,
            entryId = "e",
        )

        assertIs<CompletionOutcome.Rejected>(outcome)
    }

    @Test
    fun `введённое вручную время начисляет баллы так же, как время трекинга`() {
        val task = scheduleTask(
            Task(id = "t", title = "Задача", importance = Importance.IMPORTANT),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val outcome = CompletionEngine.complete(
            taskId = "t",
            tasks = listOf(task),
            entries = emptyList(),
            manualMinutes = 30,
            today = date,
            entryId = "manual",
        )
        val completed = assertIs<CompletionOutcome.Completed>(outcome)
        val manual = completed.entries.single()
        assertEquals(TimeSource.MANUAL, manual.source)
        assertEquals(60.0, PointsEngine.pointsFor(manual, task))

        val tracked = TimeEntry("tracked", "t", 30, date, TimeSource.TRACKING)
        assertEquals(
            PointsEngine.pointsFor(tracked, task),
            PointsEngine.pointsFor(manual, task),
        )
    }

    @Test
    fun `задача с трекингом отмечается выполненной без запроса времени`() {
        val task = scheduleTask(Task(id = "t", title = "Задача"), date, minuteOfDay(9, 0), 60)
        val tracked = TimeEntry("tracked", "t", 10, date, TimeSource.TRACKING)

        val outcome = CompletionEngine.complete(
            taskId = "t",
            tasks = listOf(task),
            entries = listOf(tracked),
            manualMinutes = null,
            today = date,
            entryId = "unused",
        )

        val completed = assertIs<CompletionOutcome.Completed>(outcome)
        assertTrue(completed.tasks.single().completed)
        assertEquals(1, completed.entries.size)
        assertNull(completed.entries.singleOrNull { it.source == TimeSource.MANUAL })
    }
}
