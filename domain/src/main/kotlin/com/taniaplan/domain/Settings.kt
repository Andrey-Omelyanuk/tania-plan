package com.taniaplan.domain

import kotlinx.datetime.LocalDate

data class PlannerSettings(
    val wakeMinute: Int = 7 * 60,
    val sleepMinute: Int = 23 * 60,
    val progressMode: ProgressMode = ProgressMode.BY_COMPLETION,
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
)

data class DayOverride(
    val date: LocalDate,
    val wakeMinute: Int? = null,
    val sleepMinute: Int? = null,
)

object DayScheduleSettings {
    fun wakeMinute(
        date: LocalDate,
        settings: PlannerSettings,
        overrides: List<DayOverride>,
    ): Int = overrides.firstOrNull { it.date == date }?.wakeMinute ?: settings.wakeMinute

    fun sleepMinute(
        date: LocalDate,
        settings: PlannerSettings,
        overrides: List<DayOverride>,
    ): Int = overrides.firstOrNull { it.date == date }?.sleepMinute ?: settings.sleepMinute
}
