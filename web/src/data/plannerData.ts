import {
  DEFAULT_SETTINGS,
  type DayOverride,
  type PlannerSettings,
  type Task,
  type TaskTemplate,
  type TimeEntry,
  type TrackingSession,
} from '../domain'

export interface PlannerData {
  readonly tasks: Task[]
  readonly sessions: TrackingSession[]
  readonly entries: TimeEntry[]
  readonly templates: TaskTemplate[]
  readonly settings: PlannerSettings
  readonly dayOverrides: DayOverride[]
}

export const EMPTY_DATA: PlannerData = {
  tasks: [],
  sessions: [],
  entries: [],
  templates: [],
  settings: DEFAULT_SETTINGS,
  dayOverrides: [],
}
