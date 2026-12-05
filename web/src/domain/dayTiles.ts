import type { LocalDate } from './dates'
import { isScheduled, type Task } from './model'
import { Periods } from './periods'

/** What the tile's icon draws: the task's state, or its first letter while it is still ahead. */
export type TileIcon = 'CHECK' | 'CROSS' | 'PLAY' | 'LETTER'

export interface DayTile {
  readonly task: Task
  readonly icon: TileIcon
  readonly letter: string
  /** Set only when the task is placed on this very day at a time. */
  readonly startMinute: number | null
}

export const DayTiles = {
  build(args: { tasks: readonly Task[]; date: LocalDate; trackedTaskIds: ReadonlySet<string> }): DayTile[] {
    const { tasks, date, trackedTaskIds } = args
    return (
      Periods.tasksForHorizon(tasks, 'DAY', date)
        // A subtask is seen inside its task; tiles of their own would crowd the grid.
        .filter((task) => task.parentId === null)
        .map((task) => ({
          task,
          icon: iconOf(task, trackedTaskIds),
          letter: firstLetter(task.title),
          startMinute: isScheduled(task) && task.scheduledDate === date ? task.startMinute : null,
        }))
        .sort((a, b) => compareStarts(a.startMinute, b.startMinute) || a.task.createdAtMillis - b.task.createdAtMillis)
    )
  },
}

function iconOf(task: Task, trackedTaskIds: ReadonlySet<string>): TileIcon {
  if (task.completed) return 'CHECK'
  if (task.notDone) return 'CROSS'
  if (trackedTaskIds.has(task.id)) return 'PLAY'
  return 'LETTER'
}

function firstLetter(title: string): string {
  // Array.from splits by code points, so a title starting with an emoji keeps it whole.
  return (Array.from(title.trim())[0] ?? '?').toLocaleUpperCase('ru')
}

/** Timed tasks first, by start; tasks without a time keep their order after them. */
function compareStarts(a: number | null, b: number | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a - b
}
