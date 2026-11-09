package com.taniaplan.app.widget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.taniaplan.app.PlannerApplication

class WidgetActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val repository = (context.applicationContext as PlannerApplication).repository
        val handler = WidgetActionHandler(repository)

        when (intent.action) {
            WidgetActions.ACTION_START -> {
                intent.getStringExtra(WidgetActions.EXTRA_TASK_ID)?.let {
                    handler.handle(WidgetAction.StartTracking(it))
                }
            }

            WidgetActions.ACTION_STOP -> {
                intent.getStringExtra(WidgetActions.EXTRA_SESSION_ID)?.let {
                    handler.handle(WidgetAction.StopTracking(it))
                }
            }
        }

        NowWidgetProvider.updateAll(context)
    }
}
