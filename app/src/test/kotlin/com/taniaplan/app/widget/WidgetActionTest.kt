package com.taniaplan.app.widget

import com.taniaplan.app.data.FilePlannerRepository
import com.taniaplan.app.data.PlannerStore
import com.taniaplan.domain.Task
import com.taniaplan.domain.minuteOfDay
import com.taniaplan.domain.scheduleTask
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.LocalTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toInstant
import org.junit.Test
import java.io.File
import java.nio.file.Files
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class WidgetActionTest {
    private val date = LocalDate(2026, 11, 9)
    private val zone = TimeZone.UTC

    private fun at(hour: Int, minute: Int): Long =
        LocalDateTime(date, LocalTime(hour, minute)).toInstant(zone).toEpochMilliseconds()

    private fun repository(clock: () -> Long): FilePlannerRepository {
        val dir = Files.createTempDirectory("tania-plan-widget").toFile()
        val repo = FilePlannerRepository(
            store = PlannerStore(File(dir, "planner.json")),
            clock = clock,
            timeZone = zone,
        )
        repo.load()
        repo.addTask(
            scheduleTask(
                Task(id = "t", title = "Задача"),
                date,
                minuteOfDay(9, 0),
                60,
            ),
        )
        return repo
    }

    @Test
    fun `из виджета можно запустить трекинг задачи`() {
        val repo = repository { at(9, 0) }
        val handler = WidgetActionHandler(repo)

        handler.handle(WidgetAction.StartTracking("t"))

        val session = repo.data.value.sessions.single()
        assertTrue(session.isActive)
        assertEquals("t", session.taskId)
    }

    @Test
    fun `из виджета можно остановить трекинг`() {
        var now = at(9, 0)
        val repo = repository { now }
        val handler = WidgetActionHandler(repo)
        handler.handle(WidgetAction.StartTracking("t"))
        val sessionId = repo.data.value.sessions.single().id

        now = at(9, 10)
        handler.handle(WidgetAction.StopTracking(sessionId))

        assertTrue(repo.data.value.sessions.none { it.isActive })
        assertEquals(10, repo.data.value.entries.single().minutes)
    }

    @Test
    fun `нажатие на задачу в виджете открывает её`() {
        val repo = repository { at(9, 0) }
        val handler = WidgetActionHandler(repo)

        val result = handler.handle(WidgetAction.OpenTask("t"))

        assertEquals(WidgetActionResult.OpenTask("t"), result)
    }
}
