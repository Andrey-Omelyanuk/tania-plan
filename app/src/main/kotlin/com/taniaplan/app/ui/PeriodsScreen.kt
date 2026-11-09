package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.Horizon
import com.taniaplan.domain.Periods
import com.taniaplan.domain.toPeriodType
import kotlinx.datetime.LocalDate

@Composable
fun PeriodsScreen(
    date: LocalDate,
    data: PlannerData,
    horizon: Horizon,
    onHorizonChange: (Horizon) -> Unit,
    onDateChange: (LocalDate) -> Unit,
    onTaskClick: (String) -> Unit,
) {
    val period = horizon.toPeriodType()
    val tasks = remember(date, horizon, data.tasks) {
        Periods.tasksForHorizon(data.tasks, horizon, date)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        DateNavigator(
            label = periodLabel(date, period),
            onPrevious = { onDateChange(date.shift(period, -1)) },
            onNext = { onDateChange(date.shift(period, 1)) },
        )
        ChoiceChips(
            options = Horizon.entries.map { it to horizonLabel(it) },
            selected = horizon,
            onSelect = onHorizonChange,
        )
        Spacer(Modifier.height(8.dp))

        if (tasks.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "Задач на этот период нет.\nДобавьте задачу с горизонтом «${horizonLabel(horizon)}».",
                    textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 88.dp),
            ) {
                items(tasks, key = { it.id }) { task ->
                    TaskRow(
                        task = task,
                        progress = progressPercent(
                            taskId = task.id,
                            tasks = data.tasks,
                            entries = data.entries,
                            mode = data.settings.progressMode,
                        ),
                        onClick = { onTaskClick(task.id) },
                    )
                }
            }
        }
    }
}
