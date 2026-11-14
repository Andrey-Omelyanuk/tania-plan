package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.taniaplan.domain.Horizon
import com.taniaplan.domain.Importance
import com.taniaplan.domain.MINUTES_PER_DAY
import com.taniaplan.domain.Task
import com.taniaplan.domain.formatMinuteOfDay
import com.taniaplan.domain.minuteOfDay
import com.taniaplan.domain.scheduleTask
import kotlinx.datetime.LocalDate
import java.util.UUID

@Composable
fun TaskEditorDialog(
    state: TaskEditorState,
    onDismiss: () -> Unit,
    onSave: (Task) -> Unit,
) {
    val initial = state.initialTask
    var title by rememberSaveable { mutableStateOf(initial?.title.orEmpty()) }
    var importanceName by rememberSaveable {
        mutableStateOf((initial?.importance ?: Importance.NORMAL).name)
    }
    var horizonName by rememberSaveable {
        mutableStateOf((initial?.horizon ?: state.defaultHorizon).name)
    }
    var dueDateText by rememberSaveable {
        mutableStateOf((initial?.dueDate ?: state.defaultDate).toString())
    }
    var scheduled by rememberSaveable {
        mutableStateOf(initial?.isScheduled ?: (state.parentId == null))
    }
    var scheduledDateText by rememberSaveable {
        mutableStateOf((initial?.scheduledDate ?: state.defaultDate).toString())
    }
    var startText by rememberSaveable {
        mutableStateOf(formatMinuteOfDay(initial?.startMinute ?: minuteOfDay(9, 0)))
    }
    var durationText by rememberSaveable {
        mutableStateOf((initial?.durationMinutes?.takeIf { it > 0 } ?: 30).toString())
    }
    var error by remember { mutableStateOf<String?>(null) }

    val importance = runCatching { Importance.valueOf(importanceName) }
        .getOrDefault(Importance.NORMAL)
    val horizon = runCatching { Horizon.valueOf(horizonName) }
        .getOrDefault(Horizon.DAY)

    fun submit() {
        if (title.isBlank()) {
            error = "Введите название"
            return
        }
        val dueDate = parseDateOrNull(dueDateText)
        if (dueDate == null) {
            error = "Срок в формате ГГГГ-ММ-ДД"
            return
        }

        var scheduledDate: LocalDate? = null
        var startMinute: Int? = null
        var duration = 0
        if (scheduled) {
            val date = parseDateOrNull(scheduledDateText)
            val start = parseTimeOrNull(startText)
            val minutes = durationText.toIntOrNull()
            when {
                date == null -> {
                    error = "Дата в формате ГГГГ-ММ-ДД"
                    return
                }

                start == null -> {
                    error = "Время начала в формате ЧЧ:ММ"
                    return
                }

                minutes == null || minutes <= 0 -> {
                    error = "Длительность должна быть больше нуля"
                    return
                }

                start + minutes > MINUTES_PER_DAY -> {
                    error = "Задача не должна выходить за сутки"
                    return
                }
            }
            scheduledDate = date
            startMinute = start
            duration = minutes
        }

        var task = initial?.copy(
            title = title.trim(),
            importance = importance,
            horizon = horizon,
            dueDate = dueDate,
            parentId = initial.parentId ?: state.parentId,
        ) ?: Task(
            id = UUID.randomUUID().toString(),
            parentId = state.parentId,
            title = title.trim(),
            importance = importance,
            horizon = horizon,
            dueDate = dueDate,
            createdAtMillis = System.currentTimeMillis(),
        )

        task = if (scheduled) {
            scheduleTask(
                task = task,
                date = scheduledDate ?: dueDate,
                startMinute = startMinute ?: 0,
                durationMinutes = duration,
            )
        } else {
            task.copy(
                scheduledDate = null,
                startMinute = null,
                durationMinutes = 0,
            )
        }

        onSave(task)
    }

    // AlertDialog ограничивает тело диалога небольшой высотой, поэтому полная форма
    // помещается только во внутренний скролл. Здесь окно занимает весь экран (минус
    // системные отступы), поля скроллятся, а шапка и кнопки всегда на виду.
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(horizontal = 12.dp, vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = maxHeight),
                shape = RoundedCornerShape(24.dp),
                tonalElevation = 6.dp,
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = if (initial == null) "Новая задача" else "Изменить задачу",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(
                            start = 24.dp,
                            end = 24.dp,
                            top = 20.dp,
                            bottom = 12.dp,
                        ),
                    )
                    Column(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedTextField(
                            value = title,
                            onValueChange = { title = it },
                            label = { Text("Название") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Text("Важность", style = MaterialTheme.typography.labelMedium)
                        ChoiceChips(
                            options = listOf(
                                Importance.IMPORTANT to "Важная",
                                Importance.NORMAL to "Обычная",
                                Importance.UNIMPORTANT to "Неважная",
                            ),
                            selected = importance,
                            onSelect = { importanceName = it.name },
                        )
                        Text("Горизонт", style = MaterialTheme.typography.labelMedium)
                        ChoiceChips(
                            options = Horizon.entries.map { it to horizonLabel(it) },
                            selected = horizon,
                            onSelect = { horizonName = it.name },
                        )
                        OutlinedTextField(
                            value = dueDateText,
                            onValueChange = { dueDateText = it },
                            label = { Text("Срок (ГГГГ-ММ-ДД)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "Поставить в день",
                                modifier = Modifier.weight(1f),
                            )
                            Switch(
                                checked = scheduled,
                                onCheckedChange = { scheduled = it },
                            )
                        }
                        if (scheduled) {
                            OutlinedTextField(
                                value = scheduledDateText,
                                onValueChange = { scheduledDateText = it },
                                label = { Text("Дата (ГГГГ-ММ-ДД)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = startText,
                                    onValueChange = { startText = it },
                                    label = { Text("Начало") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                OutlinedTextField(
                                    value = durationText,
                                    onValueChange = { durationText = it },
                                    label = { Text("Минут") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                        error?.let {
                            Text(text = it, color = MaterialTheme.colorScheme.error)
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        TextButton(onClick = onDismiss) {
                            Text("Отмена")
                        }
                        TextButton(onClick = ::submit) {
                            Text("Сохранить")
                        }
                    }
                }
            }
        }
    }
}
