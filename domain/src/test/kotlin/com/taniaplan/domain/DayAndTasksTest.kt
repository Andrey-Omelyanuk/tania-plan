package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class DayAndTasksTest {
    private val date = LocalDate(2026, 11, 9)

    @Test
    fun `задаче задаются начало и длительность с точностью до минуты`() {
        val task = Task(id = "1", title = "Позвонить")
        val scheduled = scheduleTask(task, date, minuteOfDay(9, 37), 13)

        assertEquals(577, scheduled.startMinute)
        assertEquals(13, scheduled.durationMinutes)
        assertEquals(date, scheduled.scheduledDate)
    }

    @Test
    fun `перетаскивание задачи меняет её время начала, а остальные задачи остаются на своих местах`() {
        val first = scheduleTask(Task(id = "a", title = "Первая"), date, minuteOfDay(9, 0), 30)
        val second = scheduleTask(Task(id = "b", title = "Вторая"), date, minuteOfDay(10, 0), 45)

        val moved = moveTask(listOf(first, second), "a", minuteOfDay(11, 15))

        assertEquals(minuteOfDay(11, 15), moved.first { it.id == "a" }.startMinute)
        assertEquals(30, moved.first { it.id == "a" }.durationMinutes)
        assertEquals(minuteOfDay(10, 0), moved.first { it.id == "b" }.startMinute)
        assertEquals(45, moved.first { it.id == "b" }.durationMinutes)
    }

    @Test
    fun `пересекающиеся задачи видны в сетке одновременно`() {
        val first = scheduleTask(Task(id = "a", title = "Первая"), date, minuteOfDay(9, 0), 60)
        val second = scheduleTask(Task(id = "b", title = "Вторая"), date, minuteOfDay(9, 30), 60)

        val timeline = DayTimeline.build(date, minuteOfDay(7, 0), minuteOfDay(23, 0), listOf(first, second))

        assertEquals(2, timeline.tasks.size)
        assertEquals(2, timeline.laneCount)
        assertTrue(timeline.tasks.map { it.lane }.toSet() == setOf(0, 1))
    }

    @Test
    fun `дневная сетка показывает только время бодрствования`() {
        val timeline = DayTimeline.build(
            date = date,
            wakeMinute = minuteOfDay(7, 30),
            sleepMinute = minuteOfDay(23, 15),
            tasks = emptyList(),
        )

        assertEquals(minuteOfDay(7, 30), timeline.visibleMinutes.first)
        assertEquals(minuteOfDay(23, 14), timeline.visibleMinutes.last)
        assertEquals(minuteOfDay(23, 15) - minuteOfDay(7, 30), timeline.visibleMinutes.count())
    }

    @Test
    fun `у задачи есть важность`() {
        val task = Task(id = "1", title = "Задача", importance = Importance.IMPORTANT)

        assertEquals(Importance.IMPORTANT, task.importance)
        assertEquals(2.0, task.importance.coefficient)
        assertEquals(1.0, Importance.NORMAL.coefficient)
        assertEquals(0.5, Importance.UNIMPORTANT.coefficient)
    }

    @Test
    fun `у задачи есть горизонт`() {
        val task = Task(id = "1", title = "Задача", horizon = Horizon.WEEK)

        assertEquals(Horizon.WEEK, task.horizon)
    }

    @Test
    fun `у задачи есть срок`() {
        val task = Task(id = "1", title = "Задача", dueDate = date)

        assertEquals(date, task.dueDate)
    }

    @Test
    fun `подзадачи вкладываются друг в друга без ограничения глубины`() {
        val tasks = (1..6).map { level ->
            Task(
                id = level.toString(),
                parentId = if (level == 1) null else (level - 1).toString(),
                title = "Уровень $level",
                createdAtMillis = level.toLong(),
            )
        }
        val tree = TaskTree(tasks)

        assertEquals(5, tree.depth("6"))
        assertEquals(listOf("6"), tree.leafDescendants("1").map { it.id })
        assertEquals(5, tree.descendants("1").size)
    }
}
