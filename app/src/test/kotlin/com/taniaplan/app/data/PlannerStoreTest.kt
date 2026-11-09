package com.taniaplan.app.data

import com.taniaplan.domain.Importance
import com.taniaplan.domain.PeriodType
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.PointsEngine
import com.taniaplan.domain.ProgressCalculator
import com.taniaplan.domain.ProgressMode
import com.taniaplan.domain.StatisticsEngine
import com.taniaplan.domain.Task
import com.taniaplan.domain.TaskTemplate
import com.taniaplan.domain.TemplateItem
import com.taniaplan.domain.ThemeMode
import com.taniaplan.domain.TimeEntry
import com.taniaplan.domain.TimeSource
import com.taniaplan.domain.TrackingEngine
import com.taniaplan.domain.TrackingSession
import com.taniaplan.domain.minuteOfDay
import com.taniaplan.domain.scheduleTask
import kotlinx.datetime.LocalDate
import org.junit.Test
import java.io.File
import java.nio.file.Files
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class PlannerStoreTest {
    private val date = LocalDate(2026, 11, 9)

    private fun tempFile(): File {
        val dir = Files.createTempDirectory("tania-plan-test").toFile()
        return File(dir, "planner.json")
    }

    private fun sampleData(now: Long): PlannerData {
        val task = scheduleTask(
            Task(
                id = "t",
                title = "Задача",
                importance = Importance.IMPORTANT,
                dueDate = date,
                createdAtMillis = 1,
            ),
            date,
            minuteOfDay(9, 0),
            60,
        )
        val session = TrackingSession(
            id = "s",
            taskId = "t",
            startedAtMillis = now - 5 * 60_000,
        )
        val entry = TimeEntry("e", "t", 30, date, TimeSource.TRACKING)
        val template = TaskTemplate(
            id = "tpl",
            name = "Утро",
            items = listOf(TemplateItem("Зарядка", Importance.NORMAL, minuteOfDay(8, 0), 15)),
        )
        return PlannerData(
            tasks = listOf(task),
            sessions = listOf(session),
            entries = listOf(entry),
            templates = listOf(template),
            settings = PlannerSettings(
                wakeMinute = minuteOfDay(6, 0),
                sleepMinute = minuteOfDay(22, 0),
                progressMode = ProgressMode.BY_TIME,
                themeMode = ThemeMode.DARK,
            ),
            dayOverrides = emptyList(),
        )
    }

    @Test
    fun `после перезапуска задачи, трекинг, проценты и баллы остаются на месте`() {
        val file = tempFile()
        val now = 1_800_000_000_000L
        val data = sampleData(now)
        PlannerStore(file).save(data)

        val reloaded = PlannerStore(file).load()

        assertEquals(data.tasks, reloaded.tasks)
        assertEquals(data.sessions, reloaded.sessions)
        assertEquals(data.entries, reloaded.entries)
        assertEquals(data.templates, reloaded.templates)
        assertEquals(data.settings, reloaded.settings)

        val active = reloaded.sessions.single()
        assertTrue(active.isActive)
        assertTrue(TrackingEngine.elapsedMinutes(active, now) >= 5)

        val progress = ProgressCalculator(
            tasks = reloaded.tasks,
            mode = reloaded.settings.progressMode,
            actualMinutes = { id -> PointsEngine.actualMinutes(reloaded.entries, id) },
        ).percent("t")
        assertEquals(50, progress)

        val stats = StatisticsEngine.forPeriod(
            reloaded.tasks,
            reloaded.entries,
            PeriodType.DAY,
            date,
        )
        assertEquals(60.0, stats.points)
    }

    @Test
    fun `трекинг продолжается после закрытия и повторного открытия приложения`() {
        val file = tempFile()
        val now = 1_800_000_000_000L
        PlannerStore(file).save(sampleData(now))

        val reloaded = PlannerStore(file).load()
        val session = reloaded.sessions.single()

        assertTrue(session.isActive)
        assertEquals(12, TrackingEngine.elapsedMinutes(session, now + 7 * 60_000))
    }

    @Test
    fun `выбранная тема сохраняется после перезапуска`() {
        val file = tempFile()
        PlannerStore(file).save(sampleData(1_800_000_000_000L))

        val reloaded = PlannerStore(file).load()

        assertEquals(ThemeMode.DARK, reloaded.settings.themeMode)
    }
}
