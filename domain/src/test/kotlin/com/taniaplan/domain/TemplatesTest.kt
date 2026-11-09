package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals

class TemplatesTest {
    private val date = LocalDate(2026, 11, 9)

    private fun sourceTasks(): List<Task> {
        val root = scheduleTask(
            Task(id = "root", title = "Утро", importance = Importance.IMPORTANT, createdAtMillis = 1),
            date,
            minuteOfDay(8, 0),
            60,
        )
        val child = Task(
            id = "child",
            parentId = "root",
            title = "Зарядка",
            importance = Importance.UNIMPORTANT,
            durationMinutes = 15,
            createdAtMillis = 2,
        )
        return listOf(root, child)
    }

    @Test
    fun `шаблон сохраняет задачи и подзадачи с длительностями и важностью`() {
        val template = TemplateEngine.fromTask("tpl", "Утро", "root", sourceTasks())
        val item = template!!.items.single()

        assertEquals("Утро", item.title)
        assertEquals(Importance.IMPORTANT, item.importance)
        assertEquals(60, item.durationMinutes)
        assertEquals("Зарядка", item.children.single().title)
        assertEquals(Importance.UNIMPORTANT, item.children.single().importance)
        assertEquals(15, item.children.single().durationMinutes)
    }

    @Test
    fun `применение шаблона создаёт на выбранном дне копию задач и подзадач`() {
        val template = TemplateEngine.fromTask("tpl", "Утро", "root", sourceTasks())!!
        var counter = 0
        val applied = TemplateEngine.apply(template, date) { "new-${counter++}" }

        val root = applied.first { it.parentId == null }
        val child = applied.first { it.parentId == root.id }

        assertEquals("Утро", root.title)
        assertEquals(date, root.scheduledDate)
        assertEquals(minuteOfDay(8, 0), root.startMinute)
        assertEquals("Зарядка", child.title)
        assertNotEquals("root", root.id)
        assertNotEquals("child", child.id)
        assertEquals(2, applied.size)
    }

    @Test
    fun `изменение созданной из шаблона задачи не меняет шаблон`() {
        val template = TemplateEngine.fromTask("tpl", "Утро", "root", sourceTasks())!!
        var counter = 0
        val first = TemplateEngine.apply(template, date) { "new-${counter++}" }
        val changed = first.map { if (it.parentId == null) it.copy(title = "Другое") else it }
        val second = TemplateEngine.apply(template, date) { "other-${counter++}" }

        assertEquals("Утро", template.items.single().title)
        assertEquals("Утро", second.first { it.parentId == null }.title)
        assertEquals("Другое", changed.first { it.parentId == null }.title)
    }
}
