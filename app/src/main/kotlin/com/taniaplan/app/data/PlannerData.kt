package com.taniaplan.app.data

import com.taniaplan.domain.DayOverride
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.Task
import com.taniaplan.domain.TaskTemplate
import com.taniaplan.domain.TimeEntry
import com.taniaplan.domain.TrackingSession

data class PlannerData(
    val tasks: List<Task> = emptyList(),
    val sessions: List<TrackingSession> = emptyList(),
    val entries: List<TimeEntry> = emptyList(),
    val templates: List<TaskTemplate> = emptyList(),
    val settings: PlannerSettings = PlannerSettings(),
    val dayOverrides: List<DayOverride> = emptyList(),
)
