package com.taniaplan.app.data

import com.taniaplan.domain.DayOverride
import com.taniaplan.domain.Horizon
import com.taniaplan.domain.Importance
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.ProgressMode
import com.taniaplan.domain.Task
import com.taniaplan.domain.TaskTemplate
import com.taniaplan.domain.TemplateItem
import com.taniaplan.domain.ThemeMode
import com.taniaplan.domain.TimeEntry
import com.taniaplan.domain.TimeSource
import com.taniaplan.domain.TrackingSession
import kotlinx.datetime.LocalDate
import kotlinx.serialization.Serializable

@Serializable
data class PlannerDataDto(
    val tasks: List<TaskDto> = emptyList(),
    val sessions: List<SessionDto> = emptyList(),
    val entries: List<EntryDto> = emptyList(),
    val templates: List<TemplateDto> = emptyList(),
    val settings: SettingsDto = SettingsDto(),
    val dayOverrides: List<DayOverrideDto> = emptyList(),
)

@Serializable
data class TaskDto(
    val id: String,
    val parentId: String? = null,
    val title: String,
    val importance: String = Importance.NORMAL.name,
    val horizon: String = Horizon.DAY.name,
    val dueDate: String? = null,
    val scheduledDate: String? = null,
    val startMinute: Int? = null,
    val durationMinutes: Int = 0,
    val completed: Boolean = false,
    val notDone: Boolean = false,
    val rolledOver: Boolean = false,
    val createdAtMillis: Long = 0L,
)

@Serializable
data class SessionDto(
    val id: String,
    val taskId: String,
    val startedAtMillis: Long,
    val endedAtMillis: Long? = null,
)

@Serializable
data class EntryDto(
    val id: String,
    val taskId: String,
    val minutes: Int,
    val date: String,
    val source: String,
)

@Serializable
data class TemplateDto(
    val id: String,
    val name: String,
    val items: List<TemplateItemDto> = emptyList(),
)

@Serializable
data class TemplateItemDto(
    val title: String,
    val importance: String = Importance.NORMAL.name,
    val startMinute: Int? = null,
    val durationMinutes: Int = 0,
    val children: List<TemplateItemDto> = emptyList(),
)

@Serializable
data class SettingsDto(
    val wakeMinute: Int = 7 * 60,
    val sleepMinute: Int = 23 * 60,
    val progressMode: String = ProgressMode.BY_COMPLETION.name,
    val themeMode: String = ThemeMode.SYSTEM.name,
)

@Serializable
data class DayOverrideDto(
    val date: String,
    val wakeMinute: Int? = null,
    val sleepMinute: Int? = null,
)

fun PlannerData.toDto(): PlannerDataDto = PlannerDataDto(
    tasks = tasks.map { it.toDto() },
    sessions = sessions.map { SessionDto(it.id, it.taskId, it.startedAtMillis, it.endedAtMillis) },
    entries = entries.map {
        EntryDto(it.id, it.taskId, it.minutes, it.date.toString(), it.source.name)
    },
    templates = templates.map { it.toDto() },
    settings = SettingsDto(
        wakeMinute = settings.wakeMinute,
        sleepMinute = settings.sleepMinute,
        progressMode = settings.progressMode.name,
        themeMode = settings.themeMode.name,
    ),
    dayOverrides = dayOverrides.map {
        DayOverrideDto(it.date.toString(), it.wakeMinute, it.sleepMinute)
    },
)

fun PlannerDataDto.toDomain(): PlannerData = PlannerData(
    tasks = tasks.map { it.toDomain() },
    sessions = sessions.map {
        TrackingSession(it.id, it.taskId, it.startedAtMillis, it.endedAtMillis)
    },
    entries = entries.map {
        TimeEntry(
            id = it.id,
            taskId = it.taskId,
            minutes = it.minutes,
            date = parseDate(it.date) ?: LocalDate(1970, 1, 1),
            source = enumOrDefault(it.source, TimeSource.TRACKING),
        )
    },
    templates = templates.map { it.toDomain() },
    settings = PlannerSettings(
        wakeMinute = settings.wakeMinute,
        sleepMinute = settings.sleepMinute,
        progressMode = enumOrDefault(settings.progressMode, ProgressMode.BY_COMPLETION),
        themeMode = enumOrDefault(settings.themeMode, ThemeMode.SYSTEM),
    ),
    dayOverrides = dayOverrides.mapNotNull {
        val date = parseDate(it.date) ?: return@mapNotNull null
        DayOverride(date, it.wakeMinute, it.sleepMinute)
    },
)

private fun Task.toDto(): TaskDto = TaskDto(
    id = id,
    parentId = parentId,
    title = title,
    importance = importance.name,
    horizon = horizon.name,
    dueDate = dueDate?.toString(),
    scheduledDate = scheduledDate?.toString(),
    startMinute = startMinute,
    durationMinutes = durationMinutes,
    completed = completed,
    notDone = notDone,
    rolledOver = rolledOver,
    createdAtMillis = createdAtMillis,
)

private fun TaskDto.toDomain(): Task = Task(
    id = id,
    parentId = parentId,
    title = title,
    importance = enumOrDefault(importance, Importance.NORMAL),
    horizon = enumOrDefault(horizon, Horizon.DAY),
    dueDate = parseDate(dueDate),
    scheduledDate = parseDate(scheduledDate),
    startMinute = startMinute,
    durationMinutes = durationMinutes,
    completed = completed,
    notDone = notDone,
    rolledOver = rolledOver,
    createdAtMillis = createdAtMillis,
)

private fun TaskTemplate.toDto(): TemplateDto = TemplateDto(
    id = id,
    name = name,
    items = items.map { it.toDto() },
)

private fun TemplateItem.toDto(): TemplateItemDto = TemplateItemDto(
    title = title,
    importance = importance.name,
    startMinute = startMinute,
    durationMinutes = durationMinutes,
    children = children.map { it.toDto() },
)

private fun TemplateDto.toDomain(): TaskTemplate = TaskTemplate(
    id = id,
    name = name,
    items = items.map { it.toDomain() },
)

private fun TemplateItemDto.toDomain(): TemplateItem = TemplateItem(
    title = title,
    importance = enumOrDefault(importance, Importance.NORMAL),
    startMinute = startMinute,
    durationMinutes = durationMinutes,
    children = children.map { it.toDomain() },
)

private fun parseDate(value: String?): LocalDate? =
    value?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

private inline fun <reified T : Enum<T>> enumOrDefault(value: String, default: T): T =
    runCatching { enumValueOf<T>(value) }.getOrDefault(default)
