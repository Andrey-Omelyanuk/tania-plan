package com.taniaplan.app.data

import com.taniaplan.domain.CompletionEngine
import com.taniaplan.domain.CompletionOutcome
import com.taniaplan.domain.DayOverride
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.RolloverEngine
import com.taniaplan.domain.Task
import com.taniaplan.domain.TaskTree
import com.taniaplan.domain.TemplateEngine
import com.taniaplan.domain.TimeEntry
import com.taniaplan.domain.TimeSource
import com.taniaplan.domain.TrackingEngine
import com.taniaplan.domain.moveTask
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.datetime.Instant
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime
import java.util.UUID

interface PlannerRepository {
    val data: StateFlow<PlannerData>

    fun load()
    fun addTask(task: Task)
    fun addTasks(tasks: List<Task>)
    fun updateTask(task: Task)
    fun deleteTask(taskId: String)
    fun moveTask(taskId: String, startMinute: Int)
    fun startTracking(taskId: String)
    fun stopTracking(sessionId: String)
    fun completeTask(taskId: String, manualMinutes: Int?): CompletionOutcome
    fun markNotDone(taskId: String)
    fun rollOverTo(today: LocalDate)
    fun applyTemplate(templateId: String, date: LocalDate)
    fun saveTemplateFromTask(taskId: String, name: String)
    fun updateSettings(settings: PlannerSettings)
    fun setDayOverride(date: LocalDate, wakeMinute: Int?, sleepMinute: Int?)
    fun clearDayOverride(date: LocalDate)
}

class FilePlannerRepository(
    private val store: PlannerStore,
    private val clock: () -> Long = { System.currentTimeMillis() },
    private val timeZone: TimeZone = TimeZone.currentSystemDefault(),
) : PlannerRepository {
    private val _data = MutableStateFlow(PlannerData())
    override val data: StateFlow<PlannerData> = _data.asStateFlow()

    @Synchronized
    override fun load() {
        _data.value = store.load()
    }

    @Synchronized
    override fun addTask(task: Task) {
        persist(_data.value.copy(tasks = _data.value.tasks + task))
    }

    @Synchronized
    override fun addTasks(tasks: List<Task>) {
        if (tasks.isEmpty()) return
        persist(_data.value.copy(tasks = _data.value.tasks + tasks))
    }

    @Synchronized
    override fun updateTask(task: Task) {
        persist(
            _data.value.copy(
                tasks = _data.value.tasks.map { if (it.id == task.id) task else it },
            ),
        )
    }

    @Synchronized
    override fun deleteTask(taskId: String) {
        val current = _data.value
        val tree = TaskTree(current.tasks)
        val ids = setOf(taskId) + tree.descendants(taskId).map { it.id }
        persist(
            current.copy(
                tasks = current.tasks.filterNot { it.id in ids },
                sessions = current.sessions.filterNot { it.taskId in ids },
                entries = current.entries.filterNot { it.taskId in ids },
            ),
        )
    }

    @Synchronized
    override fun moveTask(taskId: String, startMinute: Int) {
        persist(_data.value.copy(tasks = moveTask(_data.value.tasks, taskId, startMinute)))
    }

    @Synchronized
    override fun startTracking(taskId: String) {
        val sessions = TrackingEngine.start(
            sessions = _data.value.sessions,
            taskId = taskId,
            nowMillis = clock(),
            id = UUID.randomUUID().toString(),
        )
        if (sessions != _data.value.sessions) {
            persist(_data.value.copy(sessions = sessions))
        }
    }

    @Synchronized
    override fun stopTracking(sessionId: String) {
        val result = TrackingEngine.stop(
            sessions = _data.value.sessions,
            sessionId = sessionId,
            nowMillis = clock(),
            timeZone = timeZone,
            entryId = UUID.randomUUID().toString(),
        )
        if (result.sessions != _data.value.sessions) {
            persist(
                _data.value.copy(
                    sessions = result.sessions,
                    entries = result.entry?.let { _data.value.entries + it } ?: _data.value.entries,
                ),
            )
        }
    }

    @Synchronized
    override fun completeTask(taskId: String, manualMinutes: Int?): CompletionOutcome {
        val current = _data.value
        val now = clock()
        val activeSessions = current.sessions.filter { it.taskId == taskId && it.isActive }
        val activeEntries = activeSessions.mapNotNull { session ->
            val minutes = TrackingEngine.elapsedMinutes(session, now)
            if (minutes > 0) {
                TimeEntry(
                    id = UUID.randomUUID().toString(),
                    taskId = taskId,
                    minutes = minutes,
                    date = TrackingEngine.dateOf(session.startedAtMillis, timeZone),
                    source = TimeSource.TRACKING,
                )
            } else {
                null
            }
        }

        val outcome = CompletionEngine.complete(
            taskId = taskId,
            tasks = current.tasks,
            entries = current.entries + activeEntries,
            manualMinutes = manualMinutes,
            today = today(),
            entryId = UUID.randomUUID().toString(),
        )
        if (outcome is CompletionOutcome.Completed) {
            val stoppedSessions = current.sessions.map { session ->
                if (session.taskId == taskId && session.isActive) {
                    session.copy(endedAtMillis = maxOf(now, session.startedAtMillis))
                } else {
                    session
                }
            }
            persist(
                current.copy(
                    tasks = outcome.tasks,
                    entries = outcome.entries,
                    sessions = stoppedSessions,
                ),
            )
        }
        return outcome
    }

    @Synchronized
    override fun markNotDone(taskId: String) {
        val current = _data.value
        var sessions = current.sessions
        var entries = current.entries

        current.sessions
            .filter { it.taskId == taskId && it.isActive }
            .forEach { session ->
                val stopped = TrackingEngine.stop(
                    sessions = sessions,
                    sessionId = session.id,
                    nowMillis = clock(),
                    timeZone = timeZone,
                    entryId = UUID.randomUUID().toString(),
                )
                sessions = stopped.sessions
                stopped.entry?.let { entries = entries + it }
            }

        persist(
            current.copy(
                tasks = CompletionEngine.markNotDone(taskId, current.tasks),
                sessions = sessions,
                entries = entries,
            ),
        )
    }

    @Synchronized
    override fun rollOverTo(today: LocalDate) {
        val result = RolloverEngine.rollOverTo(_data.value.tasks, today)
        if (result.movedTaskIds.isNotEmpty()) {
            persist(_data.value.copy(tasks = result.tasks))
        }
    }

    @Synchronized
    override fun applyTemplate(templateId: String, date: LocalDate) {
        val template = _data.value.templates.firstOrNull { it.id == templateId } ?: return
        val tasks = TemplateEngine.apply(
            template = template,
            date = date,
            createdAt = clock,
            idFactory = { UUID.randomUUID().toString() },
        )
        persist(_data.value.copy(tasks = _data.value.tasks + tasks))
    }

    @Synchronized
    override fun saveTemplateFromTask(taskId: String, name: String) {
        val template = TemplateEngine.fromTask(
            templateId = UUID.randomUUID().toString(),
            name = name,
            rootTaskId = taskId,
            tasks = _data.value.tasks,
        ) ?: return
        persist(_data.value.copy(templates = _data.value.templates + template))
    }

    @Synchronized
    override fun updateSettings(settings: PlannerSettings) {
        persist(_data.value.copy(settings = settings))
    }

    @Synchronized
    override fun setDayOverride(date: LocalDate, wakeMinute: Int?, sleepMinute: Int?) {
        val overrides = _data.value.dayOverrides.filterNot { it.date == date }
        val updated = if (wakeMinute == null && sleepMinute == null) {
            overrides
        } else {
            overrides + DayOverride(date, wakeMinute, sleepMinute)
        }
        persist(_data.value.copy(dayOverrides = updated))
    }

    @Synchronized
    override fun clearDayOverride(date: LocalDate) {
        persist(_data.value.copy(dayOverrides = _data.value.dayOverrides.filterNot { it.date == date }))
    }

    private fun persist(updated: PlannerData) {
        _data.value = updated
        store.save(updated)
    }

    private fun today(): LocalDate =
        Instant.fromEpochMilliseconds(clock()).toLocalDateTime(timeZone).date
}
