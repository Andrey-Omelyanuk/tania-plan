import {
  DEFAULT_SETTINGS,
  type DayOverride,
  type PlannerSettings,
  type ScheduleRule,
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
  readonly schedules: ScheduleRule[]
  readonly settings: PlannerSettings
  readonly dayOverrides: DayOverride[]
}

export const EMPTY_DATA: PlannerData = {
  tasks: [],
  sessions: [],
  entries: [],
  templates: [],
  schedules: [],
  settings: DEFAULT_SETTINGS,
  dayOverrides: [],
}
