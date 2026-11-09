package com.taniaplan.domain

class TaskTree(private val tasks: List<Task>) {
    private val byId = tasks.associateBy { it.id }
    private val children = tasks.groupBy { it.parentId }

    fun task(id: String): Task? = byId[id]

    fun childrenOf(parentId: String?): List<Task> =
        children[parentId].orEmpty().sortedBy { it.createdAtMillis }

    fun roots(): List<Task> = childrenOf(null)

    fun descendants(id: String): List<Task> {
        val result = mutableListOf<Task>()
        val visited = mutableSetOf<String>()
        val stack = ArrayDeque(childrenOf(id))
        while (stack.isNotEmpty()) {
            val current = stack.removeFirst()
            if (!visited.add(current.id)) continue
            result += current
            stack.addAll(childrenOf(current.id))
        }
        return result
    }

    fun leafDescendants(id: String): List<Task> {
        val result = mutableListOf<Task>()
        val visited = mutableSetOf<String>()
        val stack = ArrayDeque(childrenOf(id))
        while (stack.isNotEmpty()) {
            val current = stack.removeFirst()
            if (!visited.add(current.id)) continue
            val currentChildren = childrenOf(current.id)
            if (currentChildren.isEmpty()) {
                result += current
            } else {
                stack.addAll(currentChildren)
            }
        }
        return result
    }

    fun depth(id: String): Int {
        var current = byId[id] ?: return 0
        var depth = 0
        val visited = mutableSetOf<String>()
        while (current.parentId != null && visited.add(current.id)) {
            current = byId[current.parentId] ?: break
            depth += 1
        }
        return depth
    }
}
