package com.taniaplan.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.taniaplan.app.data.PlannerData
import com.taniaplan.domain.TaskTemplate
import com.taniaplan.domain.TemplateItem
import kotlinx.datetime.DatePeriod
import kotlinx.datetime.LocalDate
import kotlinx.datetime.plus

@Composable
fun TemplatesScreen(
    date: LocalDate,
    data: PlannerData,
    onDateChange: (LocalDate) -> Unit,
    onApply: (String) -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        DateNavigator(
            label = "Применить на ${date.ru()}",
            onPrevious = { onDateChange(date + DatePeriod(days = -1)) },
            onNext = { onDateChange(date + DatePeriod(days = 1)) },
        )
        Text(
            text = "Шаблоны",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.SemiBold,
        )
        Spacer(Modifier.height(8.dp))

        if (data.templates.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "Шаблонов пока нет.\nОткройте задачу и сохраните её как шаблон.",
                    textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 24.dp),
            ) {
                items(data.templates, key = { it.id }) { template ->
                    TemplateCard(
                        template = template,
                        date = date,
                        onApply = { onApply(template.id) },
                    )
                }
            }
        }
    }
}

@Composable
private fun TemplateCard(
    template: TaskTemplate,
    date: LocalDate,
    onApply: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp)) {
            Text(
                text = template.name,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "${countItems(template.items)} задач · ${date.ru()}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(8.dp))
            Button(onClick = onApply) {
                Text("Применить")
            }
        }
    }
}

private fun countItems(items: List<TemplateItem>): Int =
    items.sumOf { 1 + countItems(it.children) }
