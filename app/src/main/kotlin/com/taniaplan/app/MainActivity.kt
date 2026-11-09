package com.taniaplan.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.taniaplan.app.ui.PlannerApp
import com.taniaplan.app.ui.PlannerViewModel
import com.taniaplan.app.ui.TaniaPlanTheme
import com.taniaplan.app.widget.WidgetActions

class MainActivity : ComponentActivity() {
    private var openTaskId by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        openTaskId = intent.getStringExtra(WidgetActions.EXTRA_OPEN_TASK_ID)

        val repository = (application as PlannerApplication).repository
        setContent {
            val viewModel: PlannerViewModel = viewModel(
                factory = PlannerViewModel.factory(repository),
            )
            val data by viewModel.data.collectAsStateWithLifecycle()
            TaniaPlanTheme(themeMode = data.settings.themeMode) {
                PlannerApp(
                    viewModel = viewModel,
                    data = data,
                    initialOpenTaskId = openTaskId,
                    onOpenTaskConsumed = { openTaskId = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        openTaskId = intent.getStringExtra(WidgetActions.EXTRA_OPEN_TASK_ID)
    }
}
