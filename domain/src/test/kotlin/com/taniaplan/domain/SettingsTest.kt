package com.taniaplan.domain

import kotlinx.datetime.LocalDate
import org.junit.Test
import kotlin.test.assertEquals

class SettingsTest {
    private val date = LocalDate(2026, 11, 9)
    private val nextDate = LocalDate(2026, 11, 10)

    @Test
    fun `в настройках задаются время подъёма и отбоя`() {
        val settings = PlannerSettings(
            wakeMinute = minuteOfDay(6, 30),
            sleepMinute = minuteOfDay(22, 45),
        )

        assertEquals(minuteOfDay(6, 30), DayScheduleSettings.wakeMinute(date, settings, emptyList()))
        assertEquals(minuteOfDay(22, 45), DayScheduleSettings.sleepMinute(date, settings, emptyList()))
    }

    @Test
    fun `для отдельного дня время подъёма и отбоя можно переопределить`() {
        val settings = PlannerSettings(
            wakeMinute = minuteOfDay(7, 0),
            sleepMinute = minuteOfDay(23, 0),
        )
        val overrides = listOf(
            DayOverride(
                date = date,
                wakeMinute = minuteOfDay(5, 0),
                sleepMinute = minuteOfDay(21, 30),
            ),
        )

        assertEquals(minuteOfDay(5, 0), DayScheduleSettings.wakeMinute(date, settings, overrides))
        assertEquals(minuteOfDay(21, 30), DayScheduleSettings.sleepMinute(date, settings, overrides))
        assertEquals(minuteOfDay(7, 0), DayScheduleSettings.wakeMinute(nextDate, settings, overrides))
        assertEquals(minuteOfDay(23, 0), DayScheduleSettings.sleepMinute(nextDate, settings, overrides))
    }

    @Test
    fun `в настройках можно переключить расчёт процента на отработанное время`() {
        val task = Task(id = "t", title = "Задача", durationMinutes = 60)
        val settings = PlannerSettings(progressMode = ProgressMode.BY_TIME)
        val calculator = ProgressCalculator(
            tasks = listOf(task),
            mode = settings.progressMode,
            actualMinutes = { 30 },
        )

        assertEquals(ProgressMode.BY_TIME, settings.progressMode)
        assertEquals(50, calculator.percent("t"))
    }

    @Test
    fun `тему можно переключить между светлой, тёмной и системной`() {
        val settings = PlannerSettings()

        assertEquals(ThemeMode.SYSTEM, settings.themeMode)
        assertEquals(ThemeMode.LIGHT, settings.copy(themeMode = ThemeMode.LIGHT).themeMode)
        assertEquals(ThemeMode.DARK, settings.copy(themeMode = ThemeMode.DARK).themeMode)
    }
}
