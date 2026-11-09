package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.LocalTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toInstant
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class TrackingAndPointsTest {
    private val date = LocalDate(2026, 11, 9)
    private val zone = TimeZone.UTC

    private fun at(hour: Int, minute: Int, second: Int = 0): Long =
        LocalDateTime(date, LocalTime(hour, minute, second)).toInstant(zone).toEpochMilliseconds()

    @Test
    fun `трекинг запускается из карточки задачи`() {
        val sessions = TrackingEngine.start(emptyList(), "task", at(9, 0), "session")

        assertEquals(1, sessions.size)
        assertEquals("task", sessions.first().taskId)
        assertTrue(sessions.first().isActive)
    }

    @Test
    fun `несколько задач можно трекать одновременно`() {
        val first = TrackingEngine.start(emptyList(), "a", at(9, 0), "s1")
        val second = TrackingEngine.start(first, "b", at(9, 1), "s2")

        assertEquals(2, second.count { it.isActive })
        assertEquals(setOf("a", "b"), second.map { it.taskId }.toSet())
    }

    @Test
    fun `во время трекинга видно прошедшее время`() {
        val session = TrackingSession(id = "s", taskId = "task", startedAtMillis = at(9, 0))

        assertEquals(12, TrackingEngine.elapsedMinutes(session, at(9, 12, 34)))
    }

    @Test
    fun `после планового конца трекинг продолжается и показывает переработку`() {
        val task = scheduleTask(
            Task(id = "task", title = "Задача"),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val session = TrackingSession(id = "s", taskId = "task", startedAtMillis = at(9, 0))

        assertEquals(15, TrackingEngine.overtimeMinutes(session, task, at(10, 15), zone))
        assertEquals(75, TrackingEngine.elapsedMinutes(session, at(10, 15)))
    }

    @Test
    fun `баллы за задачу равны отработанным минутам, умноженным на коэффициент важности`() {
        assertEquals(60.0, PointsEngine.pointsFor(30, Importance.IMPORTANT))
        assertEquals(30.0, PointsEngine.pointsFor(30, Importance.NORMAL))
        assertEquals(15.0, PointsEngine.pointsFor(30, Importance.UNIMPORTANT))
    }

    @Test
    fun `после остановки трекинга баллы сразу видны в статистике`() {
        val task = scheduleTask(
            Task(id = "task", title = "Задача", importance = Importance.IMPORTANT),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val session = TrackingSession(id = "s", taskId = "task", startedAtMillis = at(9, 0))
        val stopped = TrackingEngine.stop(listOf(session), "s", at(9, 30), zone, "entry")
        val entry = assertNotNull(stopped.entry)

        val stats = StatisticsEngine.forPeriod(listOf(task), listOf(entry), PeriodType.DAY, date)

        assertEquals(60.0, stats.points)
        assertEquals(30, stats.actualMinutes)
    }
}
