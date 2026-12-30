import {
  daysBetween,
  plusDays,
  plusMonths,
  type LocalDate,
} from './dates'
import { Periods, inRange } from './periods'

export type BudgetCategory =
  | 'GENERAL'
  | 'GROCERIES'
  | 'HOUSING'
  | 'TRANSPORT'
  | 'HEALTH'
  | 'ENTERTAINMENT'
  | 'CATS'
  | 'SAVINGS'
  | 'OTHER'
export const BUDGET_EXPENSE_CATEGORIES: readonly BudgetCategory[] = [
  'GROCERIES',
  'HOUSING',
  'TRANSPORT',
  'HEALTH',
  'ENTERTAINMENT',
  'CATS',
  'SAVINGS',
  'OTHER',
]
export const BUDGET_CATEGORIES: readonly BudgetCategory[] = [
  'GENERAL',
  ...BUDGET_EXPENSE_CATEGORIES,
]
export const BUDGET_CATEGORY_LABEL: Record<BudgetCategory, string> = {
  GENERAL: 'Общий',
  GROCERIES: 'Продукты',
  HOUSING: 'Жильё и коммуналка',
  TRANSPORT: 'Транспорт',
  HEALTH: 'Здоровье',
  ENTERTAINMENT: 'Развлечения',
  CATS: 'Коты',
  SAVINGS: 'Накопления',
  OTHER: 'Прочее',
}

export type BudgetItemType = 'EXPENSE' | 'PAYMENT'
export const BUDGET_ITEM_TYPES: readonly BudgetItemType[] = ['EXPENSE', 'PAYMENT']

export type BudgetPeriod = 'DAY' | 'WEEK' | 'MONTH'
export const BUDGET_PERIODS: readonly BudgetPeriod[] = ['DAY', 'WEEK', 'MONTH']
export const BUDGET_PERIOD_LABEL: Record<BudgetPeriod, string> = {
  DAY: 'День',
  WEEK: 'Неделя',
  MONTH: 'Месяц',
}
export const BUDGET_PERIOD_ACCUSATIVE: Record<BudgetPeriod, string> = {
  DAY: 'на день',
  WEEK: 'на неделю',
  MONTH: 'на месяц',
}

export interface BudgetItem {
  readonly id: string
  readonly category: BudgetCategory
  readonly title: string
  readonly planned: number
  readonly actual: number
  readonly date: LocalDate
  readonly type: BudgetItemType
  /** For planned limits: which period the plan belongs to; missing means monthly. */
  readonly budgetPeriod?: BudgetPeriod
}

export type HealthEventType = 'VACCINATION' | 'CHECKUP' | 'MEDICATION' | 'DOCTOR' | 'DOCUMENT' | 'OTHER'
export const HEALTH_EVENT_TYPES: readonly HealthEventType[] = [
  'VACCINATION',
  'CHECKUP',
  'MEDICATION',
  'DOCTOR',
  'DOCUMENT',
  'OTHER',
]
export const HEALTH_TYPE_LABEL: Record<HealthEventType, string> = {
  VACCINATION: 'Прививка',
  CHECKUP: 'Чек-ап',
  MEDICATION: 'Лекарство',
  DOCTOR: 'Врач',
  DOCUMENT: 'Документы',
  OTHER: 'Другое',
}

export type HealthStatus = 'PLANNED' | 'DONE' | 'OVERDUE'
export const HEALTH_STATUSES: readonly HealthStatus[] = ['PLANNED', 'DONE', 'OVERDUE']
export const HEALTH_STATUS_LABEL: Record<HealthStatus, string> = {
  PLANNED: 'Запланировано',
  DONE: 'Сделано',
  OVERDUE: 'Просрочено',
}

export type RecurrenceKind = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export const RECURRENCE_KINDS: readonly RecurrenceKind[] = ['NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']
export const RECURRENCE_LABEL: Record<RecurrenceKind, string> = {
  NONE: 'Не повторяется',
  DAILY: 'Ежедневно',
  WEEKLY: 'Еженедельно',
  MONTHLY: 'Ежемесячно',
  YEARLY: 'Ежегодно',
}

export interface HealthEvent {
  readonly id: string
  readonly subject: string
  readonly type: HealthEventType
  readonly dueDate: LocalDate
  readonly recurrence: RecurrenceKind
  readonly status: HealthStatus
  readonly notes: string
}

export interface PetVaccination {
  readonly id: string
  readonly pet: string
  readonly vaccine: string
  readonly dueDate: LocalDate
  readonly doneDate: LocalDate | null
  readonly nextDue: LocalDate | null
}

export const RELATIONSHIP_RITUALS: readonly string[] = [
  'Совместный ужин',
  'Свидание',
  'Прогулка',
  'Распределение бытовых задач',
  'Планы на неделю',
]

export interface RelationshipCheckin {
  readonly id: string
  readonly date: LocalDate
  readonly mood: number
  readonly gratitude: string
  readonly improvement: string
  readonly plan: string
  readonly rituals: string[]
}

export type ChoreStatus = 'TODO' | 'DONE'
export interface Chore {
  readonly id: string
  readonly title: string
  readonly assignee: string
  readonly due: LocalDate | null
  readonly recurrence: RecurrenceKind
  readonly status: ChoreStatus
}

export interface ShoppingItem {
  readonly id: string
  readonly title: string
  readonly done: boolean
}

export type FamilyReminder = 'NONE' | 'DAY_BEFORE' | 'SAME_DAY'
export const FAMILY_REMINDERS: readonly FamilyReminder[] = ['NONE', 'DAY_BEFORE', 'SAME_DAY']
export const FAMILY_REMINDER_LABEL: Record<FamilyReminder, string> = {
  NONE: 'Без напоминания',
  DAY_BEFORE: 'За день',
  SAME_DAY: 'В день события',
}

export interface FamilyEvent {
  readonly id: string
  readonly title: string
  readonly date: LocalDate
  readonly time: string
  readonly participants: string[]
  readonly reminder: FamilyReminder
}

export function nextOccurrence(date: LocalDate, recurrence: RecurrenceKind): LocalDate | null {
  switch (recurrence) {
    case 'NONE':
      return null
    case 'DAILY':
      return plusDays(date, 1)
    case 'WEEKLY':
      return plusDays(date, 7)
    case 'MONTHLY':
      return plusMonths(date, 1)
    case 'YEARLY':
      return plusMonths(date, 12)
  }
}

export function effectiveHealthStatus(event: Pick<HealthEvent, 'status' | 'dueDate'>, today: LocalDate): HealthStatus {
  if (event.status === 'DONE') return 'DONE'
  if (event.dueDate < today) return 'OVERDUE'
  return 'PLANNED'
}

export function completeHealthEvent(
  event: HealthEvent,
  today: LocalDate,
  nextId: string,
): { done: HealthEvent; next: HealthEvent | null } {
  const done: HealthEvent = { ...event, status: 'DONE' }
  if (event.status === 'DONE' || event.recurrence === 'NONE') return { done, next: null }
  const nextDate = nextOccurrence(event.dueDate < today ? today : event.dueDate, event.recurrence)
  if (nextDate === null) return { done, next: null }
  return {
    done,
    next: { ...event, id: nextId, dueDate: nextDate, status: 'PLANNED' },
  }
}

export function completePetVaccination(vaccination: PetVaccination, today: LocalDate): PetVaccination {
  return {
    ...vaccination,
    doneDate: today,
    nextDue:
      vaccination.nextDue !== null && vaccination.nextDue > today
        ? vaccination.nextDue
        : plusMonths(today, 12),
  }
}

export interface CategoryBudgetRow {
  readonly category: BudgetCategory
  readonly planned: number
  readonly actual: number
}

export interface BudgetSummary {
  readonly period: BudgetPeriod
  readonly rangeStart: LocalDate
  readonly rangeEnd: LocalDate
  /** Overall limit: general budget if set, otherwise the sum of category limits. */
  readonly planned: number
  readonly generalPlanned: number
  readonly actual: number
  readonly rows: CategoryBudgetRow[]
  readonly payments: BudgetItem[]
  readonly nearestPayment: BudgetItem | null
}

function isPaymentPaid(item: BudgetItem): boolean {
  return item.actual > 0
}

export const FamilyEngine = {
  budgetSummary(
    items: readonly BudgetItem[],
    today: LocalDate,
    period: BudgetPeriod = 'MONTH',
  ): BudgetSummary {
    const range = Periods.range(period, today)
    const expenses = items.filter((item) => item.type === 'EXPENSE' && inRange(range, item.date))
    // Actual spending belongs to its date in any period; a plan (limit) belongs only to
    // the period it was set for. Legacy records without a period are monthly plans.
    const plannedExpenses = expenses.filter(
      (item) => (item.budgetPeriod ?? 'MONTH') === period,
    )
    const generalPlanned = plannedExpenses
      .filter((item) => item.category === 'GENERAL')
      .reduce((sum, item) => sum + item.planned, 0)
    const rows = BUDGET_EXPENSE_CATEGORIES.map((category) => {
      const actualOfCategory = expenses.filter((item) => item.category === category)
      const plannedOfCategory = plannedExpenses.filter((item) => item.category === category)
      return {
        category,
        planned: plannedOfCategory.reduce((sum, item) => sum + item.planned, 0),
        actual: actualOfCategory.reduce((sum, item) => sum + item.actual, 0),
      }
    })
    const categoryPlanned = rows.reduce((sum, row) => sum + row.planned, 0)
    const payments = items
      .filter((item) => item.type === 'PAYMENT' && !isPaymentPaid(item))
      .sort((a, b) => a.date.localeCompare(b.date))
    return {
      period,
      rangeStart: range.start,
      rangeEnd: range.endInclusive,
      planned: generalPlanned > 0 ? generalPlanned : categoryPlanned,
      generalPlanned,
      actual: expenses.reduce((sum, item) => sum + item.actual, 0),
      rows,
      payments,
      nearestPayment: payments[0] ?? null,
    }
  },

  isPaymentPaid,

  healthCounts(events: readonly HealthEvent[], today: LocalDate): Record<HealthStatus, number> {
    const counts: Record<HealthStatus, number> = { PLANNED: 0, DONE: 0, OVERDUE: 0 }
    for (const event of events) counts[effectiveHealthStatus(event, today)] += 1
    return counts
  },

  upcomingHealth(events: readonly HealthEvent[], today: LocalDate): HealthEvent[] {
    return [...events].sort((a, b) => {
      const first = effectiveHealthStatus(a, today)
      const second = effectiveHealthStatus(b, today)
      if (first === 'DONE' && second !== 'DONE') return 1
      if (first !== 'DONE' && second === 'DONE') return -1
      return a.dueDate.localeCompare(b.dueDate)
    })
  },

  nearestHealth(events: readonly HealthEvent[], today: LocalDate): HealthEvent | null {
    return (
      FamilyEngine.upcomingHealth(events, today).find((event) => effectiveHealthStatus(event, today) !== 'DONE') ??
      null
    )
  },

  relationshipPulse(checkins: readonly RelationshipCheckin[], today: LocalDate, weeks = 8): {
    currentWeekMood: number | null
    latest: RelationshipCheckin | null
    ritualsDone: number
    topic: string
    trend: { weekStart: LocalDate; mood: number | null }[]
  } {
    const trend: { weekStart: LocalDate; mood: number | null }[] = []
    for (let offset = weeks - 1; offset >= 0; offset -= 1) {
      const range = Periods.range('WEEK', plusDays(today, -offset * 7))
      const inWeek = checkins.filter((checkin) => inRange(range, checkin.date))
      const mood =
        inWeek.length === 0
          ? null
          : Math.round((inWeek.reduce((sum, checkin) => sum + checkin.mood, 0) / inWeek.length) * 10) / 10
      trend.push({ weekStart: range.start, mood })
    }
    const currentRange = Periods.range('WEEK', today)
    const current = checkins
      .filter((checkin) => inRange(currentRange, checkin.date))
      .sort((a, b) => b.date.localeCompare(a.date))
    const latest = current[0] ?? [...checkins].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
    const currentMood =
      current.length === 0
        ? null
        : Math.round((current.reduce((sum, checkin) => sum + checkin.mood, 0) / current.length) * 10) / 10
    const latestForWeek = current[0] ?? null
    return {
      currentWeekMood: currentMood,
      latest,
      ritualsDone: latestForWeek ? new Set(latestForWeek.rituals).size : 0,
      topic: (latestForWeek?.improvement ?? latest?.improvement ?? '').trim(),
      trend,
    }
  },

  checkinOn(checkins: readonly RelationshipCheckin[], date: LocalDate): RelationshipCheckin | null {
    return [...checkins].reverse().find((checkin) => checkin.date === date) ?? null
  },

  openChores(chores: readonly Chore[]): Chore[] {
    return chores.filter((chore) => chore.status === 'TODO')
  },

  choreUrgency(chore: Chore, today: LocalDate): 'overdue' | 'today' | 'soon' | 'ok' | null {
    if (chore.status === 'DONE') return null
    if (chore.due === null) return 'ok'
    if (chore.due < today) return 'overdue'
    if (chore.due === today) return 'today'
    if (chore.due <= plusDays(today, 3)) return 'soon'
    return 'ok'
  },

  completeChore(chore: Chore, today: LocalDate, nextId: string, assignees: readonly string[]): {
    done: Chore
    next: Chore | null
  } {
    const done: Chore = { ...chore, status: 'DONE' }
    if (chore.status === 'DONE' || chore.recurrence === 'NONE') return { done, next: null }
    const base = chore.due && chore.due >= today ? chore.due : today
    const nextDate = nextOccurrence(base, chore.recurrence)
    if (nextDate === null) return { done, next: null }
    // Rotation: the recurring chore moves to the next assignee in the household list.
    const unique = [...new Set(assignees.map((name) => name.trim()).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'ru'),
    )
    const index = unique.indexOf(chore.assignee)
    const nextAssignee = index >= 0 && unique.length > 1 ? unique[(index + 1) % unique.length]! : chore.assignee
    return {
      done,
      next: {
        ...chore,
        id: nextId,
        due: nextDate,
        status: 'TODO',
        assignee: nextAssignee,
      },
    }
  },

  rotation(chores: readonly Chore[]): { assignee: string; open: number }[] {
    const map = new Map<string, number>()
    for (const chore of FamilyEngine.openChores(chores)) {
      const name = chore.assignee.trim() || 'Без назначения'
      map.set(name, (map.get(name) ?? 0) + 1)
    }
    return [...map.entries()]
      .map(([assignee, open]) => ({ assignee, open }))
      .sort((a, b) => a.assignee.localeCompare(b.assignee, 'ru'))
  },

  upcomingEvents(events: readonly FamilyEvent[], today: LocalDate): FamilyEvent[] {
    return [...events]
      .filter((event) => event.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
  },

  activeReminders(events: readonly FamilyEvent[], today: LocalDate): FamilyEvent[] {
    return FamilyEngine.upcomingEvents(events, today).filter((event) => {
      if (event.reminder === 'NONE') return false
      const days = daysBetween(today, event.date)
      if (event.reminder === 'SAME_DAY') return days === 0
      return days >= 0 && days <= 1
    })
  },

  nextEvent(events: readonly FamilyEvent[], today: LocalDate): FamilyEvent | null {
    return FamilyEngine.upcomingEvents(events, today)[0] ?? null
  },
}
