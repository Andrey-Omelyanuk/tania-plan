import type { ProgressMode, Task } from './model'
import { TaskTree } from './taskTree'

export class ProgressCalculator {
  private readonly tree: TaskTree
  private readonly byId: Map<string, Task>
  private readonly leavesCache = new Map<string, Task[]>()

  constructor(
    tasks: readonly Task[],
    private readonly mode: ProgressMode,
    private readonly actualMinutes: (taskId: string) => number = () => 0,
  ) {
    this.tree = new TaskTree(tasks)
    this.byId = new Map(tasks.map((t) => [t.id, t]))
  }

  private leavesOf(taskId: string): Task[] {
    const task = this.byId.get(taskId)
    if (!task) return []
    let leaves = this.leavesCache.get(taskId)
    if (!leaves) {
      leaves =
        this.tree.childrenOf(taskId).length === 0 ? [task] : this.tree.leafDescendants(taskId)
      this.leavesCache.set(taskId, leaves)
    }
    return leaves
  }

  percent(taskId: string): number {
    const task = this.byId.get(taskId)
    if (!task) return 0
    if (task.completed) return 100

    const leaves = this.leavesOf(taskId)
    if (leaves.length === 0) return 0

    if (this.mode === 'BY_COMPLETION') {
      const completed = leaves.filter((l) => l.completed).length
      return clampPercent(Math.round((100 * completed) / leaves.length))
    }

    const planned = leaves.reduce((sum, l) => sum + l.durationMinutes, 0)
    if (planned <= 0) return 0
    const actual = leaves.reduce((sum, l) => sum + this.actualMinutes(l.id), 0)
    return clampPercent(Math.round((100 * actual) / planned))
  }
}

function clampPercent(value: number): number {
  return Math.min(Math.max(value, 0), 100)
}
