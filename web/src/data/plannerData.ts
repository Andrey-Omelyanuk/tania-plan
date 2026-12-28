import {
  DEFAULT_SETTINGS,
  type DayMoodEntry,
  type DayOverride,
  type DiaryEntry,
  type PlannerSettings,
  type ScheduleRule,
  type Task,
  type TaskTemplate,
  type TimeEntry,
  type TrackingSession,
  type TrainingWorkout,
} from '../domain'

export interface PlannerData {
  readonly tasks: Task[]
  readonly sessions: TrackingSession[]
  readonly entries: TimeEntry[]
  readonly templates: TaskTemplate[]
  readonly schedules: ScheduleRule[]
  readonly diaryEntries: DiaryEntry[]
  readonly dayMoods: DayMoodEntry[]
  readonly workouts: TrainingWorkout[]
  readonly settings: PlannerSettings
  readonly dayOverrides: DayOverride[]
}

export const EMPTY_DATA: PlannerData = {
  tasks: [],
  sessions: [],
  entries: [],
  templates: [],
  schedules: [],
  diaryEntries: [],
  dayMoods: [],
  workouts: [],
  settings: DEFAULT_SETTINGS,
  dayOverrides: [],
}
