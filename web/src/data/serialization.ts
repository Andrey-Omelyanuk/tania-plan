// One JSON document holds the whole planner, both in IndexedDB and in the export file.
// Unknown keys are ignored and missing ones get defaults, so a file saved by an older or newer
// version of the app still loads.
import {
  BLOG_GOAL_PERIODS,
  BLOG_POST_STATUSES,
  BUDGET_CATEGORIES,
  BUDGET_ITEM_TYPES,
  BUDGET_PERIODS,
  DAY_MOODS,
  DAY_VIEWS,
  DEFAULT_SETTINGS,
  FAMILY_REMINDERS,
  HEALTH_EVENT_TYPES,
  HEALTH_STATUSES,
  HORIZONS,
  IMPORTANCES,
  RECURRENCE_KINDS,
  REPEAT_FREQUENCIES,
  TRAINING_EXERCISE_KINDS,
  parseLocalDate,
  type BlogChecklistItem,
  type BlogGoal,
  type BlogGoalPeriod,
  type BlogPost,
  type BlogPostStatus,
  type BudgetCategory,
  type BudgetItem,
  type BudgetItemType,
  type BudgetPeriod,
  type Chore,
  type DayMood,
  type DayMoodEntry,
  type DayOverride,
  type DayView,
  type DiaryEntry,
  type FamilyEvent,
  type FamilyReminder,
  type HealthEvent,
  type HealthEventType,
  type HealthStatus,
  type Horizon,
  type Importance,
  type PetVaccination,
  type PlannerSettings,
  type ProgressMode,
  type RecurrenceKind,
  type RelationshipCheckin,
  type RepeatFrequency,
  type ScheduleRule,
  type ShoppingItem,
  type Task,
  type TaskTemplate,
  type TemplateItem,
  type ThemeMode,
  type TimeEntry,
  type TimeSource,
  type TrackingSession,
  type TrainingExercise,
  type TrainingExerciseKind,
  type TrainingWorkout,
} from '../domain'
import type { PlannerData } from './plannerData'

export class InvalidDataError extends Error {}

export function serialize(data: PlannerData): string {
  return JSON.stringify(data, null, 2)
}

/** Throws InvalidDataError when the text is not a planner file at all. */
export function deserialize(text: string): PlannerData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new InvalidDataError('Файл не похож на данные планировщика')
  }
  if (!isObject(raw)) throw new InvalidDataError('Файл не похож на данные планировщика')

  return {
    tasks: list(raw.tasks).flatMap((t) => optional(readTask(t))),
    sessions: list(raw.sessions).flatMap((s) => optional(readSession(s))),
    entries: list(raw.entries).flatMap((e) => optional(readEntry(e))),
    templates: list(raw.templates).flatMap((t) => optional(readTemplate(t))),
    schedules: list(raw.schedules).flatMap((s) => optional(readSchedule(s))),
    diaryEntries: list(raw.diaryEntries).flatMap((e) => optional(readDiaryEntry(e))),
    dayMoods: list(raw.dayMoods).flatMap((m) => optional(readDayMood(m))),
    workouts: list(raw.workouts).flatMap((w) => optional(readWorkout(w))),
    settings: readSettings(raw.settings),
    dayOverrides: list(raw.dayOverrides).flatMap((o) => optional(readOverride(o))),
    blogPosts: list(raw.blogPosts).flatMap((p) => optional(readBlogPost(p))),
    blogGoals: list(raw.blogGoals).flatMap((g) => optional(readBlogGoal(g))),
    budgetItems: list(raw.budgetItems).flatMap((i) => optional(readBudgetItem(i))),
    healthEvents: list(raw.healthEvents).flatMap((e) => optional(readHealthEvent(e))),
    petVaccinations: list(raw.petVaccinations).flatMap((v) => optional(readPetVaccination(v))),
    relationshipCheckins: list(raw.relationshipCheckins).flatMap((c) => optional(readRelationshipCheckin(c))),
    chores: list(raw.chores).flatMap((c) => optional(readChore(c))),
    shoppingItems: list(raw.shoppingItems).flatMap((i) => optional(readShoppingItem(i))),
    familyEvents: list(raw.familyEvents).flatMap((e) => optional(readFamilyEvent(e))),
  }
}

function readTask(value: unknown): Task | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  return {
    id: value.id,
    parentId: str(value.parentId),
    title: value.title,
    importance: oneOf<Importance>(value.importance, IMPORTANCES, 'NORMAL'),
    horizon: oneOf<Horizon>(value.horizon, HORIZONS, 'DAY'),
    dueDate: parseLocalDate(str(value.dueDate)),
    scheduledDate: parseLocalDate(str(value.scheduledDate)),
    startMinute: int(value.startMinute),
    durationMinutes: int(value.durationMinutes) ?? 0,
    completed: value.completed === true,
    notDone: value.notDone === true,
    rolledOver: value.rolledOver === true,
    createdAtMillis: int(value.createdAtMillis) ?? 0,
    completionEntryId: typeof value.completionEntryId === 'string' ? value.completionEntryId : null,
  }
}

function readSession(value: unknown): TrackingSession | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.taskId !== 'string') return null
  const startedAtMillis = int(value.startedAtMillis)
  if (startedAtMillis === null) return null
  return { id: value.id, taskId: value.taskId, startedAtMillis, endedAtMillis: int(value.endedAtMillis) }
}

function readEntry(value: unknown): TimeEntry | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.taskId !== 'string') return null
  return {
    id: value.id,
    taskId: value.taskId,
    minutes: int(value.minutes) ?? 0,
    date: parseLocalDate(str(value.date)) ?? '1970-01-01',
    source: oneOf<TimeSource>(value.source, ['TRACKING', 'MANUAL'], 'TRACKING'),
  }
}

function readTemplate(value: unknown): TaskTemplate | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.name !== 'string') return null
  return { id: value.id, name: value.name, items: list(value.items).flatMap((i) => optional(readItem(i))) }
}

function readItem(value: unknown): TemplateItem | null {
  if (!isObject(value) || typeof value.title !== 'string') return null
  return {
    title: value.title,
    importance: oneOf<Importance>(value.importance, IMPORTANCES, 'NORMAL'),
    startMinute: int(value.startMinute),
    durationMinutes: int(value.durationMinutes) ?? 0,
    children: list(value.children).flatMap((c) => optional(readItem(c))),
  }
}

function readSchedule(value: unknown): ScheduleRule | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  const anchorDate = parseLocalDate(str(value.anchorDate))
  if (anchorDate === null) return null
  const dayOfMonth = int(value.dayOfMonth)
  const generatedDates = list(value.generatedDates).flatMap((item) => {
    const parsed = parseLocalDate(str(item))
    return parsed ? [parsed] : []
  })
  if (generatedDates.length === 0) {
    // Files from before per-date tracking stored only the last generated day.
    const legacy = parseLocalDate(str(value.lastGeneratedDate))
    if (legacy !== null) generatedDates.push(legacy)
  }
  return {
    id: value.id,
    title: value.title,
    importance: oneOf<Importance>(value.importance, IMPORTANCES, 'NORMAL'),
    startMinute: int(value.startMinute),
    durationMinutes: int(value.durationMinutes) ?? 0,
    frequency: oneOf<RepeatFrequency>(value.frequency, REPEAT_FREQUENCIES, 'DAILY'),
    interval: Math.max(1, int(value.interval) ?? 1),
    weekdays: list(value.weekdays).filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 7),
    dayOfMonth: dayOfMonth !== null && dayOfMonth >= 1 && dayOfMonth <= 31 ? dayOfMonth : null,
    anchorDate,
    enabled: value.enabled === true,
    generatedDates,
    createdAtMillis: int(value.createdAtMillis) ?? 0,
  }
}

function readDiaryEntry(value: unknown): DiaryEntry | null {
  if (!isObject(value)) return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  const nonNegative = (raw: unknown): number | null => {
    const number = int(raw)
    return number !== null && number >= 0 ? number : null
  }
  return {
    date,
    expenditure: nonNegative(value.expenditure),
    intake: nonNegative(value.intake),
    comment: typeof value.comment === 'string' ? value.comment : '',
  }
}

function readDayMood(value: unknown): DayMoodEntry | null {
  if (!isObject(value)) return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  return { date, mood: oneOf<DayMood>(value.mood, DAY_MOODS, 'LOVE') }
}

function readWorkout(value: unknown): TrainingWorkout | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const day = int(value.dayOfWeek)
  const weeks = int(value.weekCount)
  const startDate = parseLocalDate(str(value.startDate))
  const startDateVersion = int(value.startDateVersion)
  return {
    id: value.id,
    title: typeof value.title === 'string' ? value.title : 'Тренировка',
    dayOfWeek: day !== null && day >= 1 && day <= 7 ? day : 1,
    exercises: list(value.exercises).flatMap((item) => optional(readExercise(item))),
    weekCount: weeks !== null && weeks >= 1 ? weeks : 1,
    ...(startDate ? { startDate } : {}),
    ...(startDate && value.startDateVerified === true ? { startDateVerified: true } : {}),
    ...(startDateVersion !== null ? { startDateVersion } : {}),
  }
}

function readStringMatrix(value: unknown): string[][] {
  const items = list(value)
  if (items.every((item) => typeof item === 'string')) {
    const flat = items.map((item) => (typeof item === 'string' ? item : ''))
    return flat.length > 0 ? [flat] : []
  }
  return items.map((week) => list(week).map((item) => (typeof item === 'string' ? item : '')))
}

function readExercise(value: unknown): TrainingExercise | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const sets = int(value.sets)
  return {
    id: value.id,
    name: typeof value.name === 'string' ? value.name : '',
    kind: oneOf<TrainingExerciseKind>(value.kind, TRAINING_EXERCISE_KINDS, 'STRENGTH'),
    sets: sets !== null && sets >= 0 ? sets : 0,
    reference: typeof value.reference === 'string' ? value.reference : '',
    weights: readStringMatrix(value.weights),
    reps: readStringMatrix(value.reps),
    marks: readStringMatrix(value.marks),
  }
}

function readSettings(value: unknown): PlannerSettings {
  if (!isObject(value)) return DEFAULT_SETTINGS
  return {
    wakeMinute: int(value.wakeMinute) ?? DEFAULT_SETTINGS.wakeMinute,
    sleepMinute: int(value.sleepMinute) ?? DEFAULT_SETTINGS.sleepMinute,
    progressMode: oneOf<ProgressMode>(value.progressMode, ['BY_COMPLETION', 'BY_TIME'], 'BY_COMPLETION'),
    themeMode: oneOf<ThemeMode>(value.themeMode, ['SYSTEM', 'LIGHT', 'DARK'], 'SYSTEM'),
    dayView: oneOf<DayView>(value.dayView, DAY_VIEWS, DEFAULT_SETTINGS.dayView),
  }
}

function readOverride(value: unknown): DayOverride | null {
  if (!isObject(value)) return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  return { date, wakeMinute: int(value.wakeMinute), sleepMinute: int(value.sleepMinute) }
}

function readBlogPost(value: unknown): BlogPost | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  // Older files had Draft and Editing columns; both become the Montage column.
  const legacyMontage = value.status === 'DRAFT' || value.status === 'EDITING'
  const status: BlogPostStatus = legacyMontage
    ? 'MONTAGE'
    : oneOf<BlogPostStatus>(value.status, BLOG_POST_STATUSES, 'IDEA')
  return {
    id: value.id,
    title: value.title,
    status,
    tags: stringList(value.tags),
    deadline: parseLocalDate(str(value.deadline)),
    publishedAt: parseLocalDate(str(value.publishedAt)),
    wordCount: nonNegativeInt(value.wordCount) ?? 0,
    url: typeof value.url === 'string' ? value.url : '',
    views: nonNegativeInt(value.views) ?? 0,
    readRate: Math.min(nonNegativeInt(value.readRate) ?? 0, 100),
    checklist: list(value.checklist).flatMap((item) => optional(readBlogChecklistItem(item))),
  }
}

function readBlogChecklistItem(value: unknown): BlogChecklistItem | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  return {
    id: value.id,
    title: typeof value.title === 'string' ? value.title : '',
    done: value.done === true,
    ...(typeof value.taskId === 'string' ? { taskId: value.taskId } : {}),
  }
}

function readBlogGoal(value: unknown): BlogGoal | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  return {
    id: value.id,
    period: oneOf<BlogGoalPeriod>(value.period, BLOG_GOAL_PERIODS, 'WEEK'),
    target: nonNegativeInt(value.target) ?? 0,
  }
}

function readBudgetItem(value: unknown): BudgetItem | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  const hasPeriod =
    typeof value.budgetPeriod === 'string' &&
    (BUDGET_PERIODS as readonly string[]).includes(value.budgetPeriod)
  return {
    id: value.id,
    category: oneOf<BudgetCategory>(value.category, BUDGET_CATEGORIES, 'OTHER'),
    title: typeof value.title === 'string' ? value.title : '',
    planned: nonNegativeInt(value.planned) ?? 0,
    actual: nonNegativeInt(value.actual) ?? 0,
    date,
    type: oneOf<BudgetItemType>(value.type, BUDGET_ITEM_TYPES, 'EXPENSE'),
    ...(hasPeriod ? { budgetPeriod: value.budgetPeriod as BudgetPeriod } : {}),
  }
}

function readHealthEvent(value: unknown): HealthEvent | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const dueDate = parseLocalDate(str(value.dueDate))
  if (dueDate === null) return null
  return {
    id: value.id,
    subject: typeof value.subject === 'string' ? value.subject : '',
    type: oneOf<HealthEventType>(value.type, HEALTH_EVENT_TYPES, 'OTHER'),
    dueDate,
    recurrence: oneOf<RecurrenceKind>(value.recurrence, RECURRENCE_KINDS, 'NONE'),
    status: oneOf<HealthStatus>(value.status, HEALTH_STATUSES, 'PLANNED'),
    notes: typeof value.notes === 'string' ? value.notes : '',
  }
}

function readPetVaccination(value: unknown): PetVaccination | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const dueDate = parseLocalDate(str(value.dueDate))
  if (dueDate === null) return null
  return {
    id: value.id,
    pet: typeof value.pet === 'string' ? value.pet : '',
    vaccine: typeof value.vaccine === 'string' ? value.vaccine : '',
    dueDate,
    doneDate: parseLocalDate(str(value.doneDate)),
    nextDue: parseLocalDate(str(value.nextDue)),
  }
}

function readRelationshipCheckin(value: unknown): RelationshipCheckin | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  const mood = int(value.mood)
  return {
    id: value.id,
    date,
    mood: mood !== null && mood >= 1 && mood <= 5 ? mood : 3,
    gratitude: typeof value.gratitude === 'string' ? value.gratitude : '',
    improvement: typeof value.improvement === 'string' ? value.improvement : '',
    plan: typeof value.plan === 'string' ? value.plan : '',
    rituals: stringList(value.rituals),
  }
}

function readChore(value: unknown): Chore | null {
  if (!isObject(value) || typeof value.id !== 'string') return null
  return {
    id: value.id,
    title: typeof value.title === 'string' ? value.title : '',
    assignee: typeof value.assignee === 'string' ? value.assignee : '',
    due: parseLocalDate(str(value.due)),
    recurrence: oneOf<RecurrenceKind>(value.recurrence, RECURRENCE_KINDS, 'NONE'),
    status: oneOf(value.status, ['TODO', 'DONE'] as const, 'TODO'),
  }
}

function readShoppingItem(value: unknown): ShoppingItem | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  return { id: value.id, title: value.title, done: value.done === true }
}

function readFamilyEvent(value: unknown): FamilyEvent | null {
  if (!isObject(value) || typeof value.id !== 'string' || typeof value.title !== 'string') return null
  const date = parseLocalDate(str(value.date))
  if (date === null) return null
  return {
    id: value.id,
    title: value.title,
    date,
    time: typeof value.time === 'string' ? value.time : '',
    participants: stringList(value.participants),
    reminder: oneOf<FamilyReminder>(value.reminder, FAMILY_REMINDERS, 'NONE'),
  }
}

function stringList(value: unknown): string[] {
  return list(value).filter((item): item is string => typeof item === 'string')
}

function nonNegativeInt(value: unknown): number | null {
  const number = int(value)
  return number !== null && number >= 0 ? number : null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function optional<T>(value: T | null): T[] {
  return value === null ? [] : [value]
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function int(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : null
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}
