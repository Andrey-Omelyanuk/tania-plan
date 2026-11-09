package com.taniaplan.app.widget

import com.taniaplan.app.data.PlannerRepository

object WidgetActions {
    const val ACTION_START = "com.taniaplan.app.widget.START"
    const val ACTION_STOP = "com.taniaplan.app.widget.STOP"
    const val EXTRA_TASK_ID = "task_id"
    const val EXTRA_SESSION_ID = "session_id"
    const val EXTRA_OPEN_TASK_ID = "open_task_id"
}

sealed interface WidgetAction {
    data class StartTracking(val taskId: String) : WidgetAction
    data class StopTracking(val sessionId: String) : WidgetAction
    data class OpenTask(val taskId: String) : WidgetAction
}

sealed interface WidgetActionResult {
    data class OpenTask(val taskId: String) : WidgetActionResult
    data object Handled : WidgetActionResult
}

class WidgetActionHandler(private val repository: PlannerRepository) {
    fun handle(action: WidgetAction): WidgetActionResult = when (action) {
        is WidgetAction.StartTracking -> {
            repository.startTracking(action.taskId)
            WidgetActionResult.Handled
        }

        is WidgetAction.StopTracking -> {
            repository.stopTracking(action.sessionId)
            WidgetActionResult.Handled
        }

        is WidgetAction.OpenTask -> WidgetActionResult.OpenTask(action.taskId)
    }
}
