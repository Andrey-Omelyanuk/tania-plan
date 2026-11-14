package com.taniaplan.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.taniaplan.domain.Horizon
import com.taniaplan.domain.Importance
import com.taniaplan.domain.PeriodType
import com.taniaplan.domain.Periods
import com.taniaplan.domain.PointsEngine
import com.taniaplan.domain.ProgressCalculator
import com.taniaplan.domain.ProgressMode
import com.taniaplan.domain.Task
import com.taniaplan.domain.TimeEntry
import com.taniaplan.domain.formatMinuteOfDay
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalTime
import kotlinx.datetime.plus
import kotlin.math.roundToInt

private val monthsRu = listOf(
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
)

fun LocalDate.ru(): String = "%02d.%02d.%d".format(dayOfMonth, monthNumber, year)

fun LocalDate.monthRu(): String = "${monthsRu[monthNumber - 1]} $year"

fun LocalDate.weekdayRu(): String = when (dayOfWeek.name) {
    "MONDAY" -> "понедельник"
    "TUESDAY" -> "вторник"
    "WEDNESDAY" -> "среда"
    "THURSDAY" -> "четверг"
    "FRIDAY" -> "пятница"
    "SATURDAY" -> "суббота"
    else -> "воскресенье"
}

fun parseTimeOrNull(text: String): Int? {
    val parts = text.trim().split(":")
    if (parts.size != 2) return null
    val hour = parts[0].toIntOrNull() ?: return null
    val minute = parts[1].toIntOrNull() ?: return null
    if (hour !in 0..23 || minute !in 0..59) return null
    return hour * 60 + minute
}

fun parseDateOrNull(text: String): LocalDate? =
    runCatching { LocalDate.parse(text.trim()) }.getOrNull()

fun LocalDate.shift(period: PeriodType, amount: Int): LocalDate = when (period) {
    PeriodType.DAY -> this + DatePeriod(days = amount)
    PeriodType.WEEK -> this + DatePeriod(days = amount * 7)
    PeriodType.MONTH -> this + DatePeriod(months = amount)
    PeriodType.YEAR -> this + DatePeriod(years = amount)
}

fun periodLabel(date: LocalDate, period: PeriodType): String = when (period) {
    PeriodType.DAY -> "${date.ru()}, ${date.weekdayRu()}"
    PeriodType.WEEK -> {
        val range = Periods.range(period, date)
        "${range.start.ru()} – ${range.endInclusive.ru()}"
    }

    PeriodType.MONTH -> date.monthRu()
    PeriodType.YEAR -> date.year.toString()
}

fun importanceLabel(importance: Importance): String = when (importance) {
    Importance.IMPORTANT -> "Важная"
    Importance.NORMAL -> "Обычная"
    Importance.UNIMPORTANT -> "Неважная"
}

fun horizonLabel(horizon: Horizon): String = when (horizon) {
    Horizon.DAY -> "День"
    Horizon.WEEK -> "Неделя"
    Horizon.MONTH -> "Месяц"
    Horizon.YEAR -> "Год"
}

fun periodTypeLabel(period: PeriodType): String = when (period) {
    PeriodType.DAY -> "День"
    PeriodType.WEEK -> "Неделя"
    PeriodType.MONTH -> "Месяц"
    PeriodType.YEAR -> "Год"
}

fun importanceColor(importance: Importance): Color = when (importance) {
    Importance.IMPORTANT -> Color(0xFFDC2626)
    Importance.NORMAL -> Color(0xFF2563EB)
    Importance.UNIMPORTANT -> Color(0xFF6B7280)
}

fun formatPoints(points: Double): String =
    if (points == points.roundToInt().toDouble()) points.roundToInt().toString()
    else "%.1f".format(points)

fun formatMinutes(minutes: Int): String = when {
    minutes < 60 -> "$minutes мин"
    minutes % 60 == 0 -> "${minutes / 60} ч"
    else -> "${minutes / 60} ч ${minutes % 60} мин"
}

fun progressPercent(
    taskId: String,
    tasks: List<Task>,
    entries: List<TimeEntry>,
    mode: ProgressMode,
): Int = ProgressCalculator(
    tasks = tasks,
    mode = mode,
    actualMinutes = { id -> PointsEngine.actualMinutes(entries, id) },
).percent(taskId)

@Composable
fun DateNavigator(
    label: String,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onPrevious) {
            Icon(Icons.Default.ChevronLeft, contentDescription = "Предыдущий период")
        }
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.weight(1f),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
        IconButton(onClick = onNext) {
            Icon(Icons.Default.ChevronRight, contentDescription = "Следующий период")
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun <T> ChoiceChips(
    options: List<Pair<T, String>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    // Перенос строк вместо горизонтального скролла: на узких экранах длинные
    // наборы чипов иначе уезжают за край и выглядят обрезанными.
    FlowRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        options.forEach { (value, label) ->
            FilterChip(
                selected = selected == value,
                onClick = { onSelect(value) },
                label = { Text(label) },
            )
        }
    }
}

@Composable
fun TaskRow(
    task: Task,
    progress: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Spacer(
                modifier = Modifier
                    .width(8.dp)
                    .height(44.dp)
                    .clip(CircleShape)
                    .background(importanceColor(task.importance)),
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp),
            ) {
                Text(
                    text = task.title,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = horizonLabel(task.horizon),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    task.dueDate?.let {
                        Text(
                            text = "до ${it.ru()}",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    if (task.rolledOver) {
                        Text(
                            text = "перенесена",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.tertiary,
                        )
                    }
                    if (task.notDone) {
                        Text(
                            text = "не выполнена",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.error,
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { progress / 100f },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Text(
                text = "$progress%",
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

@Composable
fun InfoCard(title: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier = modifier) {
        Column(Modifier.padding(14.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

fun timeText(minute: Int?): String = minute?.let { formatMinuteOfDay(it) } ?: "—"

fun timeSpan(start: Int?, duration: Int): String =
    if (start == null) "—" else "${formatMinuteOfDay(start)}–${formatMinuteOfDay(start + duration)}"

fun parseLocalTime(text: String): LocalTime? =
    runCatching { LocalTime.parse(text.trim()) }.getOrNull()
