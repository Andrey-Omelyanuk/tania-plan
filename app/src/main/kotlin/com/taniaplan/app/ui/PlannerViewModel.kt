package com.taniaplan.app.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.taniaplan.app.data.PlannerData
import com.taniaplan.app.data.PlannerRepository
import com.taniaplan.domain.CompletionOutcome
import com.taniaplan.domain.PlannerSettings
import com.taniaplan.domain.Task
import kotlinx.coroutines.flow.StateFlow
import kotlinx.datetime.LocalDate

class PlannerViewModel(private val repository: PlannerRepository) : ViewModel() {
    val data: StateFlow<PlannerData> = repository.data

    fun addTask(task: Task) = repository.addTask(task)
    fun updateTask(task: Task) = repository.updateTask(task)
    fun deleteTask(taskId: String) = repository.deleteTask(taskId)
    fun moveTask(taskId: String, startMinute: Int) = repository.moveTask(taskId, startMinute)
    fun startTracking(taskId: String) = repository.startTracking(taskId)
    fun stopTracking(sessionId: String) = repository.stopTracking(sessionId)
    fun completeTask(taskId: String, manualMinutes: Int?): CompletionOutcome =
        repository.completeTask(taskId, manualMinutes)
    fun markNotDone(taskId: String) = repository.markNotDone(taskId)
    fun applyTemplate(templateId: String, date: LocalDate) =
        repository.applyTemplate(templateId, date)
    fun saveTemplateFromTask(taskId: String, name: String) =
        repository.saveTemplateFromTask(taskId, name)
    fun updateSettings(settings: PlannerSettings) = repository.updateSettings(settings)
    fun setDayOverride(date: LocalDate, wakeMinute: Int?, sleepMinute: Int?) =
        repository.setDayOverride(date, wakeMinute, sleepMinute)
    fun clearDayOverride(date: LocalDate) = repository.clearDayOverride(date)
    fun rollOverTo(date: LocalDate) = repository.rollOverTo(date)

    companion object {
        fun factory(repository: PlannerRepository): ViewModelProvider.Factory = viewModelFactory {
            initializer { PlannerViewModel(repository) }
        }
    }
}
