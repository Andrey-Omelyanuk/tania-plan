package com.taniaplan.domain

import kotlin.math.roundToInt

class ProgressCalculator(
    tasks: List<Task>,
    private val mode: ProgressMode,
    private val actualMinutes: (String) -> Int = { 0 },
) {
    private val tree = TaskTree(tasks)
    private val byId = tasks.associateBy { it.id }
    private val leavesCache = mutableMapOf<String, List<Task>>()

    private fun leavesOf(taskId: String): List<Task> {
        val task = byId[taskId] ?: return emptyList()
        return leavesCache.getOrPut(taskId) {
            if (tree.childrenOf(taskId).isEmpty()) listOf(task) else tree.leafDescendants(taskId)
        }
    }

    fun percent(taskId: String): Int {
        val task = byId[taskId] ?: return 0
        if (task.completed) return 100

        val leaves = leavesOf(taskId)
        if (leaves.isEmpty()) return 0

        return when (mode) {
            ProgressMode.BY_COMPLETION -> {
                val completed = leaves.count { it.completed }
                (100.0 * completed / leaves.size).roundToInt().coerceIn(0, 100)
            }

            ProgressMode.BY_TIME -> {
                val planned = leaves.sumOf { it.durationMinutes }
                if (planned <= 0) {
                    0
                } else {
                    val actual = leaves.sumOf { actualMinutes(it.id) }
                    (100.0 * actual / planned).roundToInt().coerceIn(0, 100)
                }
            }
        }
    }
}
