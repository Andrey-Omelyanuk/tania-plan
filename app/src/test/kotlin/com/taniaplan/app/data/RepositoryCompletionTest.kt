package com.taniaplan.app.data

import com.taniaplan.domain.CompletionOutcome
import com.taniaplan.domain.Importance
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
import kotlin.test.assertIs
import kotlin.test.assertTrue

class RepositoryCompletionTest {
    private val date = LocalDate(2026, 11, 9)
    private val zone = TimeZone.UTC

    private fun at(hour: Int, minute: Int): Long =
        LocalDateTime(date, LocalTime(hour, minute)).toInstant(zone).toEpochMilliseconds()

    @Test
    fun `если трекинг идёт, отметка «выполнено» останавливает его и засчитывает время`() {
        var now = at(9, 0)
        val dir = Files.createTempDirectory("tania-plan-complete").toFile()
        val repo = FilePlannerRepository(
            store = PlannerStore(File(dir, "planner.json")),
            clock = { now },
            timeZone = zone,
        )
        repo.load()
        repo.addTask(
            scheduleTask(
                Task(id = "t", title = "Задача", importance = Importance.IMPORTANT),
                date,
                minuteOfDay(9, 0),
                60,
            ),
        )
        repo.startTracking("t")

        now = at(9, 10)
        val outcome = repo.completeTask("t", null)

        assertIs<CompletionOutcome.Completed>(outcome)
        assertTrue(repo.data.value.sessions.none { it.isActive })
        assertEquals(10, repo.data.value.entries.single().minutes)
        assertTrue(repo.data.value.tasks.single().completed)
    }
}
