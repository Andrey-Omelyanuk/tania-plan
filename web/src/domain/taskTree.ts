import type { Task } from './model'

export class TaskTree {
  private readonly byId: Map<string, Task>
  private readonly children: Map<string | null, Task[]>

  constructor(tasks: readonly Task[]) {
    this.byId = new Map(tasks.map((t) => [t.id, t]))
    this.children = new Map()
    for (const task of tasks) {
      const list = this.children.get(task.parentId)
      if (list) list.push(task)
      else this.children.set(task.parentId, [task])
    }
    for (const list of this.children.values()) {
      list.sort((a, b) => a.createdAtMillis - b.createdAtMillis)
    }
  }

  task(id: string): Task | undefined {
    return this.byId.get(id)
  }

  childrenOf(parentId: string | null): Task[] {
    return this.children.get(parentId) ?? []
  }

  roots(): Task[] {
    return this.childrenOf(null)
  }

  descendants(id: string): Task[] {
    const result: Task[] = []
    const visited = new Set<string>()
    const queue = [...this.childrenOf(id)]
    while (queue.length > 0) {
      const current = queue.shift()!
      // A corrupted file could contain a parent cycle; visiting each id once keeps traversal finite.
      if (visited.has(current.id)) continue
      visited.add(current.id)
      result.push(current)
      queue.push(...this.childrenOf(current.id))
    }
    return result
  }

  leafDescendants(id: string): Task[] {
    const result: Task[] = []
    const visited = new Set<string>()
    const queue = [...this.childrenOf(id)]
    while (queue.length > 0) {
      const current = queue.shift()!
      if (visited.has(current.id)) continue
      visited.add(current.id)
      const currentChildren = this.childrenOf(current.id)
      if (currentChildren.length === 0) result.push(current)
      else queue.push(...currentChildren)
    }
    return result
  }

  depth(id: string): number {
    let current = this.byId.get(id)
    if (!current) return 0
    let depth = 0
    const visited = new Set<string>()
    while (current.parentId !== null && !visited.has(current.id)) {
      visited.add(current.id)
      const parent = this.byId.get(current.parentId)
      if (!parent) break
      current = parent
      depth += 1
    }
    return depth
  }
}
