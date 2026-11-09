package com.taniaplan.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.RadioButtonUnchecked
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.Importance
import com.taniaplan.domain.PointsEngine
import com.taniaplan.domain.Task
import com.taniaplan.domain.TaskTree
import com.taniaplan.domain.TrackingEngine
import com.taniaplan.domain.formatMinuteOfDay
import kotlinx.datetime.TimeZone

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TaskDetailDialog(
    task: Task,
    data: PlannerData,
    nowMillis: Long,
    onDismiss: () -> Unit,
    onOpenTask: (String) -> Unit,
    onStartTracking: () -> Unit,
    onStopTracking: (String) -> Unit,
    onComplete: () -> Unit,
    onMarkNotDone: () -> Unit,
    onAddSubtask: () -> Unit,
    onEdit: () -> Unit,
    onSaveTemplate: () -> Unit,
    onDelete: () -> Unit,
) {
    val tree = remember(data.tasks) { TaskTree(data.tasks) }
    val children = tree.childrenOf(task.id)
    val isParent = children.isNotEmpty()
    val activeSession = data.sessions.firstOrNull { it.taskId == task.id && it.isActive }
    val progress = progressPercent(task.id, data.tasks, data.entries, data.settings.progressMode)
    val actual = PointsEngine.actualMinutes(data.entries, task.id)
    var confirmDelete by remember { mutableStateOf(false) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            shape = RoundedCornerShape(24.dp),
            tonalElevation = 6.dp,
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = task.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.weight(1f),
                    )
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Закрыть")
                    }
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ImportanceBadge(task.importance)
                    Text(
                        text = horizonLabel(task.horizon),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    if (task.rolledOver) {
                        Text(
                            text = "перенесена",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.tertiary,
                        )
                    }
                    if (task.notDone) {
                        Text(
                            text = "не выполнена",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                }

                HorizontalDivider()

                DetailLine("Срок", task.dueDate?.ru() ?: "—")
                val startMinute = task.startMinute
                DetailLine(
                    "В плане",
                    if (startMinute == null) {
                        "—"
                    } else {
                        "${formatMinuteOfDay(startMinute)}–${formatMinuteOfDay(startMinute + task.durationMinutes)}"
                    },
                )
                DetailLine("План", formatMinutes(task.durationMinutes))
                DetailLine("Факт", formatMinutes(actual))
                DetailLine("Процент", "$progress%")

                LinearProgressIndicator(
                    progress = { progress / 100f },
                    modifier = Modifier.fillMaxWidth(),
                )

                if (activeSession != null) {
                    val elapsed = TrackingEngine.elapsedMinutes(activeSession, nowMillis)
                    val overtime = if (task.scheduledDate != null) {
                        TrackingEngine.overtimeMinutes(
                            session = activeSession,
                            task = task,
                            nowMillis = nowMillis,
                            timeZone = TimeZone.currentSystemDefault(),
                        )
                    } else {
                        0
                    }
                    Text(
                        text = "Трекинг: $elapsed мин" + if (overtime > 0) " · переработка $overtime мин" else "",
                        color = MaterialTheme.colorScheme.primary,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Button(
                        onClick = { onStopTracking(activeSession.id) },
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Default.Stop, contentDescription = null)
                        Text("Остановить трекинг")
                    }
                } else if (!task.completed && !task.notDone) {
                    Button(
                        onClick = onStartTracking,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null)
                        Text("Начать трекинг")
                    }
                }

                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    if (!isParent && !task.completed && !task.notDone) {
                        Button(onClick = onComplete) {
                            Icon(Icons.Default.Check, contentDescription = null)
                            Text("Выполнено")
                        }
                        OutlinedButton(onClick = onMarkNotDone) {
                            Text("Не выполнена")
                        }
                    }
                    TextButton(onClick = onEdit) {
                        Icon(Icons.Default.Edit, contentDescription = null)
                        Text("Изменить")
                    }
                    TextButton(onClick = onAddSubtask) {
                        Icon(Icons.Default.Add, contentDescription = null)
                        Text("Подзадача")
                    }
                    TextButton(onClick = onSaveTemplate) {
                        Icon(Icons.Default.ContentCopy, contentDescription = null)
                        Text("В шаблон")
                    }
                    TextButton(onClick = { confirmDelete = true }) {
                        Icon(Icons.Default.Delete, contentDescription = null)
                        Text("Удалить", color = MaterialTheme.colorScheme.error)
                    }
                }

                if (isParent) {
                    HorizontalDivider()
                    Text(
                        text = "Подзадачи",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                    )
                    SubtaskRows(
                        parentId = task.id,
                        depth = 0,
                        tree = tree,
                        data = data,
                        nowMillis = nowMillis,
                        onOpenTask = onOpenTask,
                    )
                }
            }
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Удалить задачу?") },
            text = { Text("Задача и все её подзадачи будут удалены.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        confirmDelete = false
                        onDelete()
                    },
                ) {
                    Text("Удалить")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) {
                    Text("Отмена")
                }
            },
        )
    }
}

@Composable
private fun DetailLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth()) {
        Text(
            text = label,
            modifier = Modifier.weight(1f),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            style = MaterialTheme.typography.bodyMedium,
        )
        Text(
            text = value,
            fontWeight = FontWeight.SemiBold,
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}

@Composable
private fun ImportanceBadge(importance: Importance) {
    Text(
        text = importanceLabel(importance),
        color = Color.White,
        style = MaterialTheme.typography.labelSmall,
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(importanceColor(importance))
            .padding(horizontal = 8.dp, vertical = 2.dp),
    )
}

@Composable
private fun SubtaskRows(
    parentId: String,
    depth: Int,
    tree: TaskTree,
    data: PlannerData,
    nowMillis: Long,
    onOpenTask: (String) -> Unit,
) {
    tree.childrenOf(parentId).forEach { child ->
        val progress = progressPercent(
            taskId = child.id,
            tasks = data.tasks,
            entries = data.entries,
            mode = data.settings.progressMode,
        )
        val active = data.sessions.firstOrNull { it.taskId == child.id && it.isActive }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { onOpenTask(child.id) }
                .padding(start = (depth * 16).dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = if (child.completed) {
                    Icons.Default.CheckCircle
                } else {
                    Icons.Default.RadioButtonUnchecked
                },
                contentDescription = if (child.completed) "Выполнена" else "Не выполнена",
                tint = if (child.completed) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = 8.dp),
            ) {
                Text(
                    text = child.title,
                    style = MaterialTheme.typography.bodyMedium,
                    textDecoration = if (child.completed) TextDecoration.LineThrough else null,
                )
                val extra = buildString {
                    append("$progress%")
                    if (active != null) {
                        append(" · ${TrackingEngine.elapsedMinutes(active, nowMillis)} мин")
                    }
                    if (child.notDone) append(" · не выполнена")
                }
                Text(
                    text = extra,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (child.notDone) {
                        MaterialTheme.colorScheme.error
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                )
            }
        }

        SubtaskRows(
            parentId = child.id,
            depth = depth + 1,
            tree = tree,
            data = data,
            nowMillis = nowMillis,
            onOpenTask = onOpenTask,
        )
    }
}
