package com.taniaplan.domain

import kotlinx.datetime.LocalDate

data class TemplateItem(
    val title: String,
    val importance: Importance = Importance.NORMAL,
    val startMinute: Int? = null,
    val durationMinutes: Int = 0,
    val children: List<TemplateItem> = emptyList(),
)

data class TaskTemplate(
    val id: String,
    val name: String,
    val items: List<TemplateItem>,
)

object TemplateEngine {
    fun fromTask(
        templateId: String,
        name: String,
        rootTaskId: String,
        tasks: List<Task>,
    ): TaskTemplate? {
        val byId = tasks.associateBy { it.id }
        val children = tasks.groupBy { it.parentId }

        fun build(task: Task): TemplateItem = TemplateItem(
            title = task.title,
            importance = task.importance,
            startMinute = task.startMinute,
            durationMinutes = task.durationMinutes,
            children = children[task.id].orEmpty()
                .sortedBy { it.createdAtMillis }
                .map(::build),
        )

        val root = byId[rootTaskId] ?: return null
        return TaskTemplate(
            id = templateId,
            name = name,
            items = listOf(build(root)),
        )
    }

    fun apply(
        template: TaskTemplate,
        date: LocalDate,
        createdAt: () -> Long = { 0L },
        idFactory: () -> String,
    ): List<Task> {
        val result = mutableListOf<Task>()
        var order = 0L

        fun create(item: TemplateItem, parentId: String?) {
            val id = idFactory()
            val scheduled = item.startMinute != null && item.durationMinutes > 0
            result += Task(
                id = id,
                parentId = parentId,
                title = item.title,
                importance = item.importance,
                horizon = Horizon.DAY,
                dueDate = date,
                scheduledDate = if (scheduled) date else null,
                startMinute = item.startMinute,
                durationMinutes = item.durationMinutes,
                createdAtMillis = createdAt() + order,
            )
            order += 1
            item.children.forEach { create(it, id) }
        }

        template.items.forEach { create(it, null) }
        return result
    }
}
