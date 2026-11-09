package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.ProgressMode
import com.taniaplan.domain.ThemeMode
import com.taniaplan.domain.formatMinuteOfDay
import kotlinx.datetime.LocalDate

@Composable
fun SettingsScreen(
    date: LocalDate,
    data: PlannerData,
    onSettingsChange: (PlannerSettings) -> Unit,
    onSetDayOverride: (LocalDate, Int?, Int?) -> Unit,
    onClearDayOverride: (LocalDate) -> Unit,
) {
    var editingWake by remember { mutableStateOf(false) }
    var editingSleep by remember { mutableStateOf(false) }
    val override = data.dayOverrides.firstOrNull { it.date == date }
    var overrideWake by remember { mutableStateOf("") }
    var overrideSleep by remember { mutableStateOf("") }
    var overrideError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(date, override, data.settings.wakeMinute, data.settings.sleepMinute) {
        overrideWake = formatMinuteOfDay(override?.wakeMinute ?: data.settings.wakeMinute)
        overrideSleep = formatMinuteOfDay(override?.sleepMinute ?: data.settings.sleepMinute)
        overrideError = null
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Настройки",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )

        SettingsSection("Распорядок дня") {
            SettingRow(
                title = "Подъём",
                value = formatMinuteOfDay(data.settings.wakeMinute),
                onEdit = { editingWake = true },
            )
            SettingRow(
                title = "Отбой",
                value = formatMinuteOfDay(data.settings.sleepMinute),
                onEdit = { editingSleep = true },
            )
        }

        SettingsSection("Процент выполнения") {
            ChoiceChips(
                options = listOf(
                    ProgressMode.BY_COMPLETION to "По выполненным",
                    ProgressMode.BY_TIME to "По времени",
                ),
                selected = data.settings.progressMode,
                onSelect = { onSettingsChange(data.settings.copy(progressMode = it)) },
            )
            Text(
                text = "По умолчанию процент считается по выполненным задачам.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        SettingsSection("Тема") {
            ChoiceChips(
                options = listOf(
                    ThemeMode.SYSTEM to "Системная",
                    ThemeMode.LIGHT to "Светлая",
                    ThemeMode.DARK to "Тёмная",
                ),
                selected = data.settings.themeMode,
                onSelect = { onSettingsChange(data.settings.copy(themeMode = it)) },
            )
        }

        SettingsSection("Этот день: ${date.ru()}") {
            Text(
                text = "Переопределение действует только на выбранный день.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = overrideWake,
                    onValueChange = { overrideWake = it },
                    label = { Text("Подъём") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = overrideSleep,
                    onValueChange = { overrideSleep = it },
                    label = { Text("Отбой") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = {
                        val wake = parseTimeOrNull(overrideWake)
                        val sleep = parseTimeOrNull(overrideSleep)
                        overrideError = when {
                            wake == null || sleep == null -> "Введите время в формате ЧЧ:ММ"
                            wake >= sleep -> "Подъём должен быть раньше отбоя"
                            else -> null
                        }
                        if (overrideError == null) {
                            onSetDayOverride(date, wake, sleep)
                        }
                    },
                ) {
                    Text("Сохранить")
                }
                TextButton(
                    onClick = {
                        onClearDayOverride(date)
                        overrideError = null
                    },
                ) {
                    Text("Сбросить")
                }
            }
            overrideError?.let {
                Text(text = it, color = MaterialTheme.colorScheme.error)
            }
        }

        Spacer(Modifier.height(24.dp))
    }

    if (editingWake) {
        TimeInputDialog(
            title = "Время подъёма",
            initial = formatMinuteOfDay(data.settings.wakeMinute),
            onDismiss = { editingWake = false },
            onConfirm = {
                onSettingsChange(data.settings.copy(wakeMinute = it))
                editingWake = false
            },
        )
    }
    if (editingSleep) {
        TimeInputDialog(
            title = "Время отбоя",
            initial = formatMinuteOfDay(data.settings.sleepMinute),
            onDismiss = { editingSleep = false },
            onConfirm = {
                onSettingsChange(data.settings.copy(sleepMinute = it))
                editingSleep = false
            },
        )
    }
}

@Composable
private fun SettingsSection(
    title: String,
    content: @Composable ColumnScope.() -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )
            content()
        }
    }
}

@Composable
private fun SettingRow(
    title: String,
    value: String,
    onEdit: () -> Unit,
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(text = title, modifier = Modifier.weight(1f))
        Text(
            text = value,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        TextButton(onClick = onEdit) {
            Text("Изменить")
        }
    }
}

@Composable
fun TimeInputDialog(
    title: String,
    initial: String,
    onDismiss: () -> Unit,
    onConfirm: (Int) -> Unit,
) {
    var text by remember { mutableStateOf(initial) }
    var error by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column {
                OutlinedTextField(
                    value = text,
                    onValueChange = { text = it },
                    label = { Text("ЧЧ:ММ") },
                    singleLine = true,
                )
                error?.let {
                    Text(text = it, color = MaterialTheme.colorScheme.error)
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val minute = parseTimeOrNull(text)
                    if (minute == null) {
                        error = "Введите время в формате ЧЧ:ММ"
                    } else {
                        onConfirm(minute)
                    }
                },
            ) {
                Text("Сохранить")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Отмена")
            }
        },
    )
}
