package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.PeriodType
import com.taniaplan.domain.StatisticsEngine
import kotlinx.datetime.LocalDate

@Composable
fun StatsScreen(
    date: LocalDate,
    data: PlannerData,
    onDateChange: (LocalDate) -> Unit,
) {
    var periodName by rememberSaveable { mutableStateOf(PeriodType.DAY.name) }
    val period = runCatching { PeriodType.valueOf(periodName) }.getOrDefault(PeriodType.DAY)
    val stats = remember(period, date, data.tasks, data.entries) {
        StatisticsEngine.forPeriod(data.tasks, data.entries, period, date)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        DateNavigator(
            label = periodLabel(date, period),
            onPrevious = { onDateChange(date.shift(period, -1)) },
            onNext = { onDateChange(date.shift(period, 1)) },
        )
        ChoiceChips(
            options = PeriodType.entries.map { it to periodTypeLabel(it) },
            selected = period,
            onSelect = { periodName = it.name },
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            InfoCard(
                title = "Баллы",
                value = formatPoints(stats.points),
                modifier = Modifier.weight(1f),
            )
            InfoCard(
                title = "Выполнено",
                value = "${stats.completedTasks}/${stats.totalTasks}",
                modifier = Modifier.weight(1f),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            InfoCard(
                title = "План",
                value = formatMinutes(stats.plannedMinutes),
                modifier = Modifier.weight(1f),
            )
            InfoCard(
                title = "Факт",
                value = formatMinutes(stats.actualMinutes),
                modifier = Modifier.weight(1f),
            )
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp)) {
                Text(
                    text = "План и факт",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                )
                Spacer(Modifier.height(8.dp))
                val ratio = if (stats.plannedMinutes <= 0) {
                    0f
                } else {
                    (stats.actualMinutes.toFloat() / stats.plannedMinutes).coerceIn(0f, 1f)
                }
                LinearProgressIndicator(
                    progress = { ratio },
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Факт ${formatMinutes(stats.actualMinutes)} из плана ${formatMinutes(stats.plannedMinutes)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}
