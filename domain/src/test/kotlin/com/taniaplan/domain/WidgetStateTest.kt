package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.LocalTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toInstant
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class WidgetStateTest {
    private val date = LocalDate(2026, 11, 9)
    private val zone = TimeZone.UTC

    private fun at(hour: Int, minute: Int): Long =
        LocalDateTime(date, LocalTime(hour, minute)).toInstant(zone).toEpochMilliseconds()

    @Test
    fun `виджет «Сейчас» показывает задачи, запланированные на текущий момент`() {
        val now = scheduleTask(Task(id = "now", title = "Сейчас"), date, minuteOfDay(9, 30), 60)
        val later = scheduleTask(Task(id = "later", title = "Потом"), date, minuteOfDay(11, 0), 60)

        val state = WidgetStateBuilder.build(listOf(now, later), emptyList(), at(10, 0), zone)

        assertEquals(listOf("now"), state.currentTasks.map { it.taskId })
    }

    @Test
    fun `виджет «Сейчас» показывает активные трекинги и их прошедшее время`() {
        val task = scheduleTask(Task(id = "t", title = "Задача"), date, minuteOfDay(9, 30), 60)
        val session = TrackingSession(id = "s", taskId = "t", startedAtMillis = at(9, 50))

        val state = WidgetStateBuilder.build(listOf(task), listOf(session), at(10, 0), zone)

        assertEquals(1, state.trackings.size)
        assertEquals("s", state.trackings.single().sessionId)
        assertEquals(10, state.trackings.single().elapsedMinutes)
    }

    @Test
    fun `нажатие на задачу в виджете открывает её`() {
        val task = scheduleTask(Task(id = "t", title = "Задача"), date, minuteOfDay(9, 30), 60)

        val state = WidgetStateBuilder.build(listOf(task), emptyList(), at(10, 0), zone)

        assertEquals("t", state.currentTasks.single().taskId)
        assertTrue(state.currentTasks.single().title.isNotBlank())
    }
}
