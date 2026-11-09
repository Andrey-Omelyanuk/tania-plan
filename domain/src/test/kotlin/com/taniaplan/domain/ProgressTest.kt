package com.taniaplan.domain

import org.junit.Test
import kotlin.test.assertEquals

class ProgressTest {
    private val defaultMode = PlannerSettings().progressMode

    @Test
    fun `по умолчанию процент задачи считается по выполненным задачам`() {
        val leaf = Task(id = "leaf", title = "Лист", completed = true)
        val calculator = ProgressCalculator(listOf(leaf), defaultMode)

        assertEquals(ProgressMode.BY_COMPLETION, defaultMode)
        assertEquals(100, calculator.percent("leaf"))
    }

    @Test
    fun `при расчёте по выполненным процент листовой задачи равен 0 или 100`() {
        val open = Task(id = "open", title = "Открытая")
        val done = Task(id = "done", title = "Закрытая", completed = true)
        val calculator = ProgressCalculator(listOf(open, done), ProgressMode.BY_COMPLETION)

        assertEquals(0, calculator.percent("open"))
        assertEquals(100, calculator.percent("done"))
    }

    @Test
    fun `при расчёте по выполненным процент родителя равен доле выполненных листовых подзадач`() {
        val parent = Task(id = "p", title = "Родитель")
        val a = Task(id = "a", parentId = "p", title = "A", completed = true)
        val b = Task(id = "b", parentId = "p", title = "B")
        val c = Task(id = "c", parentId = "p", title = "C", completed = true)
        val d = Task(id = "d", parentId = "p", title = "D")

        val calculator = ProgressCalculator(listOf(parent, a, b, c, d), ProgressMode.BY_COMPLETION)

        assertEquals(50, calculator.percent("p"))
    }

    @Test
    fun `при расчёте по времени процент листовой задачи равен отношению отработанного времени к плановому, но не больше 100`() {
        val task = Task(id = "t", title = "Задача", durationMinutes = 60)
        val calculator = ProgressCalculator(
            tasks = listOf(task),
            mode = ProgressMode.BY_TIME,
            actualMinutes = { 30 },
        )
        val over = ProgressCalculator(
            tasks = listOf(task),
            mode = ProgressMode.BY_TIME,
            actualMinutes = { 90 },
        )

        assertEquals(50, calculator.percent("t"))
        assertEquals(100, over.percent("t"))
    }

    @Test
    fun `при расчёте по времени процент родителя считается по времени его подзадач`() {
        val parent = Task(id = "p", title = "Родитель")
        val a = Task(id = "a", parentId = "p", title = "A", durationMinutes = 30)
        val b = Task(id = "b", parentId = "p", title = "B", durationMinutes = 30)

        val calculator = ProgressCalculator(
            tasks = listOf(parent, a, b),
            mode = ProgressMode.BY_TIME,
            actualMinutes = { id -> if (id == "a") 15 else 15 },
        )

        assertEquals(50, calculator.percent("p"))
    }

    @Test
    fun `отметка выполнено делает процент задачи равным 100`() {
        val task = Task(id = "t", title = "Задача", durationMinutes = 60, completed = true)
        val calculator = ProgressCalculator(
            tasks = listOf(task),
            mode = ProgressMode.BY_TIME,
            actualMinutes = { 0 },
        )

        assertEquals(100, calculator.percent("t"))
    }

    @Test
    fun `процент родителя пересчитывается сразу после изменения подзадачи`() {
        val parent = Task(id = "p", title = "Родитель")
        val child = Task(id = "c", parentId = "p", title = "Ребёнок")
        val before = ProgressCalculator(listOf(parent, child), ProgressMode.BY_COMPLETION)
        val after = ProgressCalculator(
            listOf(parent, child.copy(completed = true)),
            ProgressMode.BY_COMPLETION,
        )

        assertEquals(0, before.percent("p"))
        assertEquals(100, after.percent("p"))
    }
}
