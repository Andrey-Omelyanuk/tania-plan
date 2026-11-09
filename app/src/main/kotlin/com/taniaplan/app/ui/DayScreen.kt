package com.taniaplan.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGesturesAfterLongPress
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.DayScheduleSettings
import com.taniaplan.domain.DayTimeline
import com.taniaplan.domain.Importance
import com.taniaplan.domain.TimelineTask
import com.taniaplan.domain.TrackingEngine
import com.taniaplan.domain.TrackingSession
import com.taniaplan.domain.formatMinuteOfDay
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.LocalDate
import kotlinx.datetime.plus
import kotlin.math.abs
import kotlin.math.roundToInt

@Composable
fun DayScreen(
    date: LocalDate,
    data: PlannerData,
    nowMillis: Long,
    onDateChange: (LocalDate) -> Unit,
    onTaskClick: (String) -> Unit,
    onStartTracking: (String) -> Unit,
    onStopTracking: (String) -> Unit,
    onMoveTask: (String, Int) -> Unit,
) {
    val wake = DayScheduleSettings.wakeMinute(date, data.settings, data.dayOverrides)
    val sleep = DayScheduleSettings.sleepMinute(date, data.settings, data.dayOverrides)
    val timeline = remember(date, wake, sleep, data.tasks) {
        DayTimeline.build(date, wake, sleep, data.tasks)
    }
    val activeSessions = remember(data.sessions) {
        data.sessions.filter { it.isActive }.associateBy { it.taskId }
    }

    Column(Modifier.fillMaxSize()) {
        Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
            DateNavigator(
                label = "${date.ru()}, ${date.weekdayRu()}",
                onPrevious = { onDateChange(date + DatePeriod(days = -1)) },
                onNext = { onDateChange(date + DatePeriod(days = 1)) },
            )
            Text(
                text = "Бодрствование ${formatMinuteOfDay(wake)}–${formatMinuteOfDay(sleep)}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        if (timeline.tasks.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "На этот день задач нет. Добавьте первую.",
                    textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        } else {
            DayTimelineView(
                timeline = timeline,
                tasks = data.tasks,
                entries = data.entries,
                progressMode = data.settings.progressMode,
                activeSessions = activeSessions,
                nowMillis = nowMillis,
                onTaskClick = onTaskClick,
                onStartTracking = onStartTracking,
                onStopTracking = onStopTracking,
                onMoveTask = onMoveTask,
            )
        }
    }
}

@Composable
private fun DayTimelineView(
    timeline: DayTimeline,
    tasks: List<com.taniaplan.domain.Task>,
    entries: List<com.taniaplan.domain.TimeEntry>,
    progressMode: com.taniaplan.domain.ProgressMode,
    activeSessions: Map<String, TrackingSession>,
    nowMillis: Long,
    onTaskClick: (String) -> Unit,
    onStartTracking: (String) -> Unit,
    onStopTracking: (String) -> Unit,
    onMoveTask: (String, Int) -> Unit,
) {
    val wake = timeline.wakeMinute
    val sleep = timeline.sleepMinute
    val totalMinutes = (sleep - wake).coerceAtLeast(60)
    val scrollState = rememberScrollState()
    val minutePx = with(LocalDensity.current) { 1.dp.toPx() }
    val gridColor = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.55f)

    Row(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState),
    ) {
        TimeLabels(wake = wake, sleep = sleep, totalMinutes = totalMinutes)

        BoxWithConstraints(
            modifier = Modifier
                .weight(1f)
                .height(totalMinutes.dp)
                .padding(end = 12.dp),
        ) {
            val laneWidth = maxWidth / timeline.laneCount.coerceAtLeast(1)

            Canvas(Modifier.fillMaxSize()) {
                var minute = ((wake + 59) / 60) * 60
                while (minute <= sleep) {
                    val y = (minute - wake).toFloat() / totalMinutes * size.height
                    drawLine(
                        color = gridColor,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1f,
                    )
                    minute += 60
                }
            }

            timeline.tasks.forEach { item ->
                val visibleStart = item.startMinute.coerceIn(wake, (sleep - 1).coerceAtLeast(wake))
                val visibleEnd = (item.startMinute + item.durationMinutes)
                    .coerceIn((wake + 1).coerceAtMost(sleep), sleep)
                val heightMinutes = (visibleEnd - visibleStart).coerceAtLeast(24)
                val active = activeSessions[item.task.id]
                val progress = progressPercent(
                    taskId = item.task.id,
                    tasks = tasks,
                    entries = entries,
                    mode = progressMode,
                )

                Box(
                    modifier = Modifier
                        .offset(
                            x = laneWidth * item.lane.toFloat(),
                            y = (visibleStart - wake).dp,
                        )
                        .width((laneWidth - 4.dp).coerceAtLeast(24.dp))
                        .height(heightMinutes.dp),
                ) {
                    TimelineCard(
                        item = item,
                        active = active,
                        progress = progress,
                        nowMillis = nowMillis,
                        minutePx = minutePx,
                        wake = wake,
                        sleep = sleep,
                        onClick = { onTaskClick(item.task.id) },
                        onStart = { onStartTracking(item.task.id) },
                        onStop = { active?.let { onStopTracking(it.id) } },
                        onMove = { onMoveTask(item.task.id, it) },
                    )
                }
            }
        }
    }
}

@Composable
private fun TimeLabels(wake: Int, sleep: Int, totalMinutes: Int) {
    Box(
        modifier = Modifier
            .width(54.dp)
            .height(totalMinutes.dp),
    ) {
        var minute = ((wake + 59) / 60) * 60
        while (minute <= sleep) {
            Text(
                text = formatMinuteOfDay(minute),
                modifier = Modifier.offset(y = (minute - wake).dp - 7.dp),
                fontSize = 11.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            minute += 60
        }
    }
}

@Composable
private fun TimelineCard(
    item: TimelineTask,
    active: TrackingSession?,
    progress: Int,
    nowMillis: Long,
    minutePx: Float,
    wake: Int,
    sleep: Int,
    onClick: () -> Unit,
    onStart: () -> Unit,
    onStop: () -> Unit,
    onMove: (Int) -> Unit,
) {
    var dragDelta by remember { mutableFloatStateOf(0f) }
    val container = when {
        item.task.notDone -> MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)
        item.task.completed -> MaterialTheme.colorScheme.secondaryContainer
        item.task.importance == Importance.IMPORTANT -> MaterialTheme.colorScheme.primaryContainer
        item.task.importance == Importance.UNIMPORTANT -> MaterialTheme.colorScheme.surface
        else -> MaterialTheme.colorScheme.surfaceVariant
    }

    Card(
        modifier = Modifier
            .fillMaxSize()
            .pointerInput(item.task.id, wake, sleep) {
                detectDragGesturesAfterLongPress(
                    onDrag = { change, amount ->
                        change.consume()
                        dragDelta += amount.y
                    },
                    onDragEnd = {
                        val deltaMinutes = if (minutePx > 0f) {
                            (dragDelta / minutePx).roundToInt()
                        } else {
                            0
                        }
                        if (abs(deltaMinutes) >= 1) {
                            val newStart = (item.startMinute + deltaMinutes).coerceIn(
                                wake,
                                (sleep - item.durationMinutes).coerceAtLeast(wake),
                            )
                            onMove(newStart)
                        }
                        dragDelta = 0f
                    },
                    onDragCancel = { dragDelta = 0f },
                )
            }
            .clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = container),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 6.dp, vertical = 4.dp),
        ) {
            Text(
                text = item.task.title,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = timeSpan(item.startMinute, item.durationMinutes),
                    modifier = Modifier.weight(1f),
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Icon(
                    imageVector = if (active == null) Icons.Default.PlayArrow else Icons.Default.Stop,
                    contentDescription = if (active == null) "Начать трекинг" else "Остановить трекинг",
                    modifier = Modifier
                        .size(18.dp)
                        .clickable { if (active == null) onStart() else onStop() },
                )
            }
            if (active != null) {
                Text(
                    text = "${TrackingEngine.elapsedMinutes(active, nowMillis)} мин",
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.primary,
                )
            }
        }
        LinearProgressIndicator(
            progress = { progress / 100f },
            modifier = Modifier
                .fillMaxWidth()
                .height(3.dp),
        )
    }
}
