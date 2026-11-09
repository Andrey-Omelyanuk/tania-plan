package com.taniaplan.app.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import com.taniaplan.app.MainActivity
import com.taniaplan.app.PlannerApplication
import com.taniaplan.app.R
import com.taniaplan.domain.WidgetNowState
import com.taniaplan.domain.WidgetStateBuilder
import com.taniaplan.domain.formatMinuteOfDay
import kotlinx.datetime.TimeZone

class NowWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        appWidgetIds.forEach { id ->
            appWidgetManager.updateAppWidget(id, buildViews(context))
        }
    }

    companion object {
        fun updateAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, NowWidgetProvider::class.java)
            manager.getAppWidgetIds(component).forEach { id ->
                manager.updateAppWidget(id, buildViews(context))
            }
        }

        private data class Row(
            val text: String,
            val button: String,
            val action: PendingIntent,
            val open: PendingIntent,
        )

        private fun buildViews(context: Context): RemoteViews {
            val repository = (context.applicationContext as PlannerApplication).repository
            val data = repository.data.value
            val now = System.currentTimeMillis()
            val state = WidgetStateBuilder.build(
                tasks = data.tasks,
                sessions = data.sessions,
                nowMillis = now,
                timeZone = TimeZone.currentSystemDefault(),
            )
            val views = RemoteViews(context.packageName, R.layout.widget_now)
            val rows = rows(context, state)

            val rowIds = intArrayOf(R.id.widget_row1, R.id.widget_row2, R.id.widget_row3)
            val textIds = intArrayOf(R.id.widget_text1, R.id.widget_text2, R.id.widget_text3)
            val buttonIds = intArrayOf(R.id.widget_button1, R.id.widget_button2, R.id.widget_button3)

            rowIds.indices.forEach { index ->
                val row = rows.getOrNull(index)
                views.setViewVisibility(rowIds[index], if (row == null) View.GONE else View.VISIBLE)
                if (row != null) {
                    views.setTextViewText(textIds[index], row.text)
                    views.setTextViewText(buttonIds[index], row.button)
                    views.setOnClickPendingIntent(textIds[index], row.open)
                    views.setOnClickPendingIntent(buttonIds[index], row.action)
                }
            }
            views.setViewVisibility(
                R.id.widget_empty,
                if (rows.isEmpty()) View.VISIBLE else View.GONE,
            )
            return views
        }

        private fun rows(context: Context, state: WidgetNowState): List<Row> {
            val trackingByTask = state.trackings.associateBy { it.taskId }
            val result = mutableListOf<Row>()

            state.currentTasks.forEach { task ->
                val tracking = trackingByTask[task.taskId]
                if (tracking != null) {
                    result += Row(
                        text = "${task.title} · ${tracking.elapsedMinutes} мин",
                        button = "■",
                        action = stopIntent(context, tracking.sessionId),
                        open = openIntent(context, task.taskId),
                    )
                } else {
                    result += Row(
                        text = "${formatMinuteOfDay(task.startMinute)} ${task.title}",
                        button = "▶",
                        action = startIntent(context, task.taskId),
                        open = openIntent(context, task.taskId),
                    )
                }
            }

            val currentIds = state.currentTasks.map { it.taskId }.toSet()
            state.trackings
                .filter { it.taskId !in currentIds }
                .forEach { tracking ->
                    result += Row(
                        text = "${tracking.title} · ${tracking.elapsedMinutes} мин",
                        button = "■",
                        action = stopIntent(context, tracking.sessionId),
                        open = openIntent(context, tracking.taskId),
                    )
                }

            return result.take(3)
        }

        private fun startIntent(context: Context, taskId: String): PendingIntent {
            val intent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActions.ACTION_START
                putExtra(WidgetActions.EXTRA_TASK_ID, taskId)
            }
            return PendingIntent.getBroadcast(
                context,
                "start:$taskId".hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        private fun stopIntent(context: Context, sessionId: String): PendingIntent {
            val intent = Intent(context, WidgetActionReceiver::class.java).apply {
                action = WidgetActions.ACTION_STOP
                putExtra(WidgetActions.EXTRA_SESSION_ID, sessionId)
            }
            return PendingIntent.getBroadcast(
                context,
                "stop:$sessionId".hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        private fun openIntent(context: Context, taskId: String): PendingIntent {
            val intent = Intent(context, MainActivity::class.java).apply {
                putExtra(WidgetActions.EXTRA_OPEN_TASK_ID, taskId)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            return PendingIntent.getActivity(
                context,
                "open:$taskId".hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }
    }
}
