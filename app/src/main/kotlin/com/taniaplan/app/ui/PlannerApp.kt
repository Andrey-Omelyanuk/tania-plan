package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Today
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.CompletionOutcome
import com.taniaplan.domain.Horizon
import com.taniaplan.domain.Task
import kotlinx.coroutines.delay
import kotlinx.datetime.Clock
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn

enum class PlannerTab(val title: String, val icon: ImageVector) {
    DAY("День", Icons.Default.Today),
    PERIODS("Периоды", Icons.Default.CalendarMonth),
    TEMPLATES("Шаблоны", Icons.Default.ContentCopy),
    STATS("Статистика", Icons.Default.BarChart),
    SETTINGS("Настройки", Icons.Default.Settings),
}

data class TaskEditorState(
    val initialTask: Task? = null,
    val defaultDate: LocalDate,
    val defaultHorizon: Horizon = Horizon.DAY,
    val parentId: String? = null,
)

@Composable
fun PlannerApp(
    viewModel: PlannerViewModel,
    data: PlannerData,
    initialOpenTaskId: String?,
    onOpenTaskConsumed: () -> Unit,
) {
    val zone = remember { TimeZone.currentSystemDefault() }
    var today by remember { mutableStateOf(Clock.System.todayIn(zone)) }
    var selectedDateText by rememberSaveable { mutableStateOf(today.toString()) }
    val selectedDate = remember(selectedDateText) {
        runCatching { LocalDate.parse(selectedDateText) }.getOrDefault(today)
    }
    var tabName by rememberSaveable { mutableStateOf(PlannerTab.DAY.name) }
    val tab = runCatching { PlannerTab.valueOf(tabName) }.getOrDefault(PlannerTab.DAY)
    var periodHorizonName by rememberSaveable { mutableStateOf(Horizon.WEEK.name) }
    val periodHorizon = runCatching { Horizon.valueOf(periodHorizonName) }.getOrDefault(Horizon.WEEK)
    var detailTaskId by rememberSaveable { mutableStateOf<String?>(null) }
    var editorState by remember { mutableStateOf<TaskEditorState?>(null) }
    var manualTaskId by remember { mutableStateOf<String?>(null) }
    var templateNameTaskId by remember { mutableStateOf<String?>(null) }
    var message by remember { mutableStateOf<String?>(null) }
    val snackbarHostState = remember { SnackbarHostState() }
    var nowMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(initialOpenTaskId) {
        if (initialOpenTaskId != null) {
            detailTaskId = initialOpenTaskId
            onOpenTaskConsumed()
        }
    }

    LaunchedEffect(Unit) {
        while (true) {
            nowMillis = System.currentTimeMillis()
            val currentToday = Clock.System.todayIn(zone)
            if (currentToday != today) today = currentToday
            delay(30_000)
        }
    }

    LaunchedEffect(today) {
        viewModel.rollOverTo(today)
    }

    LaunchedEffect(message) {
        message?.let {
            snackbarHostState.showSnackbar(it)
            message = null
        }
    }

    val complete: (String) -> Unit = { taskId ->
        when (val outcome = viewModel.completeTask(taskId, null)) {
            CompletionOutcome.NeedsManualTime -> manualTaskId = taskId
            is CompletionOutcome.Rejected -> message = outcome.reason
            is CompletionOutcome.Completed -> message = "Задача выполнена"
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar {
                PlannerTab.entries.forEach { item ->
                    NavigationBarItem(
                        selected = tab == item,
                        onClick = { tabName = item.name },
                        icon = { Icon(item.icon, contentDescription = item.title) },
                        label = { Text(item.title) },
                    )
                }
            }
        },
        floatingActionButton = {
            if (tab == PlannerTab.DAY || tab == PlannerTab.PERIODS) {
                FloatingActionButton(
                    onClick = {
                        editorState = TaskEditorState(
                            defaultDate = selectedDate,
                            defaultHorizon = if (tab == PlannerTab.DAY) Horizon.DAY else periodHorizon,
                        )
                    },
                ) {
                    Icon(Icons.Default.Add, contentDescription = "Добавить задачу")
                }
            }
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            when (tab) {
                PlannerTab.DAY -> DayScreen(
                    date = selectedDate,
                    data = data,
                    nowMillis = nowMillis,
                    onDateChange = { selectedDateText = it.toString() },
                    onTaskClick = { detailTaskId = it },
                    onStartTracking = viewModel::startTracking,
                    onStopTracking = viewModel::stopTracking,
                    onMoveTask = viewModel::moveTask,
                )

                PlannerTab.PERIODS -> PeriodsScreen(
                    date = selectedDate,
                    data = data,
                    horizon = periodHorizon,
                    onHorizonChange = { periodHorizonName = it.name },
                    onDateChange = { selectedDateText = it.toString() },
                    onTaskClick = { detailTaskId = it },
                )

                PlannerTab.TEMPLATES -> TemplatesScreen(
                    date = selectedDate,
                    data = data,
                    onDateChange = { selectedDateText = it.toString() },
                    onApply = { templateId ->
                        viewModel.applyTemplate(templateId, selectedDate)
                        message = "Шаблон применён"
                    },
                )

                PlannerTab.STATS -> StatsScreen(
                    date = selectedDate,
                    data = data,
                    onDateChange = { selectedDateText = it.toString() },
                )

                PlannerTab.SETTINGS -> SettingsScreen(
                    date = selectedDate,
                    data = data,
                    onSettingsChange = viewModel::updateSettings,
                    onSetDayOverride = viewModel::setDayOverride,
                    onClearDayOverride = viewModel::clearDayOverride,
                )
            }
        }
    }

    val detailTask = detailTaskId?.let { id -> data.tasks.firstOrNull { it.id == id } }
    if (detailTask != null) {
        TaskDetailDialog(
            task = detailTask,
            data = data,
            nowMillis = nowMillis,
            onDismiss = { detailTaskId = null },
            onOpenTask = { detailTaskId = it },
            onStartTracking = { viewModel.startTracking(detailTask.id) },
            onStopTracking = viewModel::stopTracking,
            onComplete = { complete(detailTask.id) },
            onMarkNotDone = {
                viewModel.markNotDone(detailTask.id)
                detailTaskId = null
                message = "Отмечено как не выполнена"
            },
            onAddSubtask = {
                editorState = TaskEditorState(
                    defaultDate = selectedDate,
                    defaultHorizon = detailTask.horizon,
                    parentId = detailTask.id,
                )
            },
            onEdit = {
                editorState = TaskEditorState(
                    initialTask = detailTask,
                    defaultDate = selectedDate,
                    defaultHorizon = detailTask.horizon,
                )
            },
            onSaveTemplate = { templateNameTaskId = detailTask.id },
            onDelete = {
                viewModel.deleteTask(detailTask.id)
                detailTaskId = null
                message = "Задача удалена"
            },
        )
    }

    editorState?.let { state ->
        TaskEditorDialog(
            state = state,
            onDismiss = { editorState = null },
            onSave = { task ->
                if (state.initialTask == null) {
                    viewModel.addTask(task)
                } else {
                    viewModel.updateTask(task)
                }
                editorState = null
            },
        )
    }

    manualTaskId?.let { taskId ->
        ManualTimeDialog(
            taskTitle = data.tasks.firstOrNull { it.id == taskId }?.title.orEmpty(),
            onDismiss = { manualTaskId = null },
            onConfirm = { minutes ->
                when (val outcome = viewModel.completeTask(taskId, minutes)) {
                    is CompletionOutcome.Completed -> {
                        manualTaskId = null
                        message = "Задача выполнена"
                    }

                    is CompletionOutcome.Rejected -> message = outcome.reason
                    CompletionOutcome.NeedsManualTime -> Unit
                }
            },
        )
    }

    templateNameTaskId?.let { taskId ->
        val title = data.tasks.firstOrNull { it.id == taskId }?.title ?: "Задача"
        TemplateNameDialog(
            defaultName = "$title — шаблон",
            onDismiss = { templateNameTaskId = null },
            onSave = { name ->
                viewModel.saveTemplateFromTask(taskId, name)
                templateNameTaskId = null
                message = "Шаблон сохранён"
            },
        )
    }
}
