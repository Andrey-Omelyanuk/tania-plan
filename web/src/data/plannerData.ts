import {
  DEFAULT_SETTINGS,
  type BlogGoal,
  type BlogPost,
  type BudgetItem,
  type Chore,
  type DayMoodEntry,
  type DayOverride,
  type DiaryEntry,
  type FamilyEvent,
  type HealthEvent,
  type PetVaccination,
  type PlannerSettings,
  type RelationshipCheckin,
  type ScheduleRule,
  type ShoppingItem,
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
  readonly blogPosts: BlogPost[]
  readonly blogGoals: BlogGoal[]
  readonly budgetItems: BudgetItem[]
  readonly healthEvents: HealthEvent[]
  readonly petVaccinations: PetVaccination[]
  readonly relationshipCheckins: RelationshipCheckin[]
  readonly chores: Chore[]
  readonly shoppingItems: ShoppingItem[]
  readonly familyEvents: FamilyEvent[]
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
  blogPosts: [],
  blogGoals: [],
  budgetItems: [],
  healthEvents: [],
  petVaccinations: [],
  relationshipCheckins: [],
  chores: [],
  shoppingItems: [],
  familyEvents: [],
}
