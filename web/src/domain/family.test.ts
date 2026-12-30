import { describe, expect, test } from 'vitest'
import {
  FamilyEngine,
  completeHealthEvent,
  completePetVaccination,
  effectiveHealthStatus,
  localDate,
  type BudgetItem,
  type Chore,
  type FamilyEvent,
  type HealthEvent,
  type RelationshipCheckin,
} from './index'

const today = localDate(2026, 11, 9)

function event(fields: Partial<HealthEvent> & Pick<HealthEvent, 'id' | 'dueDate'>): HealthEvent {
  return {
    subject: 'Кот Барсик',
    type: 'VACCINATION',
    recurrence: 'NONE',
    status: 'PLANNED',
    notes: '',
    ...fields,
  }
}

describe('FamilyEngine', () => {
  test('бюджет считает план и факт по категориям за месяц', () => {
    const items: BudgetItem[] = [
      { id: '1', category: 'GROCERIES', title: 'Продукты', planned: 10000, actual: 6000, date: today, type: 'EXPENSE' },
      { id: '2', category: 'GROCERIES', title: 'Доставка', planned: 2000, actual: 2500, date: today, type: 'EXPENSE' },
      { id: '3', category: 'CATS', title: 'Корм', planned: 3000, actual: 1000, date: today, type: 'EXPENSE' },
      { id: '4', category: 'HOUSING', title: 'Квартплата', planned: 5000, actual: 0, date: today, type: 'PAYMENT' },
      { id: '5', category: 'HOUSING', title: 'Прошлый месяц', planned: 9000, actual: 9000, date: localDate(2026, 10, 9), type: 'EXPENSE' },
    ]
    const summary = FamilyEngine.budgetSummary(items, today)

    expect(summary.planned).toBe(15000)
    expect(summary.actual).toBe(9500)
    expect(summary.rows.find((row) => row.category === 'GROCERIES')).toMatchObject({ planned: 12000, actual: 8500 })
    expect(summary.rows.find((row) => row.category === 'HOUSING')).toMatchObject({ planned: 0, actual: 0 })
    expect(summary.payments.map((item) => item.id)).toEqual(['4'])
  })

  test('ближайшие обязательные платежи сортируются по дате', () => {
    const items: BudgetItem[] = [
      { id: 'late', category: 'HOUSING', title: 'Интернет', planned: 700, actual: 0, date: localDate(2026, 11, 15), type: 'PAYMENT' },
      { id: 'early', category: 'HOUSING', title: 'Квартплата', planned: 6000, actual: 0, date: localDate(2026, 11, 10), type: 'PAYMENT' },
      { id: 'paid', category: 'HOUSING', title: 'Оплачено', planned: 500, actual: 500, date: localDate(2026, 11, 9), type: 'PAYMENT' },
    ]
    const summary = FamilyEngine.budgetSummary(items, today)

    expect(summary.payments.map((item) => item.id)).toEqual(['early', 'late'])
    expect(summary.nearestPayment?.id).toBe('early')
  })

  test('бюджет можно считать и задавать на день, неделю или месяц', () => {
    const items: BudgetItem[] = [
      { id: 'day-limit', category: 'GROCERIES', title: 'Лимит на день', planned: 1000, actual: 0, date: today, type: 'EXPENSE', budgetPeriod: 'DAY' },
      { id: 'week-limit', category: 'GROCERIES', title: 'Лимит на неделю', planned: 5000, actual: 0, date: today, type: 'EXPENSE', budgetPeriod: 'WEEK' },
      { id: 'month-limit', category: 'GROCERIES', title: 'Лимит на месяц', planned: 20000, actual: 0, date: today, type: 'EXPENSE', budgetPeriod: 'MONTH' },
      { id: 'fact', category: 'GROCERIES', title: 'Покупка', planned: 0, actual: 700, date: today, type: 'EXPENSE', budgetPeriod: 'DAY' },
    ]

    const day = FamilyEngine.budgetSummary(items, today, 'DAY')
    const week = FamilyEngine.budgetSummary(items, today, 'WEEK')
    const month = FamilyEngine.budgetSummary(items, today, 'MONTH')

    expect(day).toMatchObject({ planned: 1000, actual: 700 })
    expect(week).toMatchObject({ planned: 5000, actual: 700 })
    expect(month).toMatchObject({ planned: 20000, actual: 700 })
    expect(day.rows.find((row) => row.category === 'GROCERIES')).toMatchObject({ planned: 1000, actual: 700 })
  })

  test('общий бюджет задаётся на период отдельно от лимитов категорий', () => {
    const items: BudgetItem[] = [
      { id: 'general', category: 'GENERAL', title: 'Общий бюджет', planned: 50000, actual: 0, date: today, type: 'EXPENSE', budgetPeriod: 'MONTH' },
      { id: 'food-limit', category: 'GROCERIES', title: 'Продукты', planned: 15000, actual: 0, date: today, type: 'EXPENSE', budgetPeriod: 'MONTH' },
      { id: 'food-fact', category: 'GROCERIES', title: 'Покупка', planned: 0, actual: 9000, date: today, type: 'EXPENSE', budgetPeriod: 'MONTH' },
    ]
    const month = FamilyEngine.budgetSummary(items, today, 'MONTH')
    const day = FamilyEngine.budgetSummary(items, today, 'DAY')

    expect(month).toMatchObject({ planned: 50000, generalPlanned: 50000, actual: 9000 })
    expect(month.rows.find((row) => row.category === 'GROCERIES')).toMatchObject({ planned: 15000, actual: 9000 })
    expect(day).toMatchObject({ planned: 0, generalPlanned: 0 })
  })

  test('просроченное событие здоровья получает статус просрочено', () => {
    const overdue = event({ id: 'h1', dueDate: localDate(2026, 11, 8) })
    const future = event({ id: 'h2', dueDate: localDate(2026, 11, 10) })
    const done = event({ id: 'h3', dueDate: localDate(2026, 11, 1), status: 'DONE' })

    expect(effectiveHealthStatus(overdue, today)).toBe('OVERDUE')
    expect(effectiveHealthStatus(future, today)).toBe('PLANNED')
    expect(effectiveHealthStatus(done, today)).toBe('DONE')
    expect(FamilyEngine.healthCounts([overdue, future, done], today)).toEqual({
      PLANNED: 1,
      DONE: 1,
      OVERDUE: 1,
    })
  })

  test('повторяющееся событие здоровья после выполнения создаёт следующее', () => {
    const recurring = event({ id: 'h1', dueDate: localDate(2026, 11, 8), recurrence: 'MONTHLY' })
    const result = completeHealthEvent(recurring, today, 'h-next')

    expect(result.done.status).toBe('DONE')
    expect(result.next).toMatchObject({ id: 'h-next', dueDate: localDate(2026, 12, 9), status: 'PLANNED' })
    expect(completeHealthEvent(event({ id: 'h2', dueDate: today }), today, 'none').next).toBeNull()
  })

  test('прививка питомца отмечается сделанной и получает следующую дату', () => {
    const vaccination = {
      id: 'v1',
      pet: 'Барсик',
      vaccine: 'Комплексная',
      dueDate: today,
      doneDate: null,
      nextDue: null,
    }
    const done = completePetVaccination(vaccination, today)

    expect(done.doneDate).toBe(today)
    expect(done.nextDue).toBe(localDate(2027, 11, 9))
  })

  test('пульс отношений считается по неделям и показывает тему для разговора', () => {
    const checkins: RelationshipCheckin[] = [
      { id: 'c1', date: localDate(2026, 11, 9), mood: 4, gratitude: 'Ужин', improvement: 'Меньше телефона', plan: 'Парк', rituals: ['Совместный ужин', 'Прогулка'] },
      { id: 'c2', date: localDate(2026, 10, 26), mood: 2, gratitude: '', improvement: '', plan: '', rituals: [] },
    ]
    const pulse = FamilyEngine.relationshipPulse(checkins, today, 4)

    expect(pulse.currentWeekMood).toBe(4)
    expect(pulse.ritualsDone).toBe(2)
    expect(pulse.topic).toBe('Меньше телефона')
    expect(pulse.trend).toHaveLength(4)
    expect(pulse.trend.at(-1)!.mood).toBe(4)
  })

  test('повторяющееся дело переходит следующему участнику ротации', () => {
    const chore: Chore = {
      id: 'ch1',
      title: 'Вынести мусор',
      assignee: 'Андрей',
      due: today,
      recurrence: 'WEEKLY',
      status: 'TODO',
    }
    const result = FamilyEngine.completeChore(chore, today, 'ch-next', ['Андрей', 'Таня'])

    expect(result.done.status).toBe('DONE')
    expect(result.next).toMatchObject({
      id: 'ch-next',
      assignee: 'Таня',
      due: localDate(2026, 11, 16),
      status: 'TODO',
    })
    expect(FamilyEngine.rotation([chore])).toEqual([{ assignee: 'Андрей', open: 1 }])
  })

  test('напоминание о событии семьи появляется накануне и в день события', () => {
    const events: FamilyEvent[] = [
      { id: 'e1', title: 'Ужин', date: today, time: '19:00', participants: ['Таня'], reminder: 'SAME_DAY' },
      { id: 'e2', title: 'Поездка', date: localDate(2026, 11, 10), time: '08:00', participants: [], reminder: 'DAY_BEFORE' },
      { id: 'e3', title: 'Далёкий праздник', date: localDate(2026, 11, 20), time: '', participants: [], reminder: 'DAY_BEFORE' },
      { id: 'e4', title: 'Без напоминания', date: today, time: '', participants: [], reminder: 'NONE' },
    ]

    expect(FamilyEngine.activeReminders(events, today).map((item) => item.id)).toEqual(['e1', 'e2'])
    expect(FamilyEngine.nextEvent(events, today)?.id).toBe('e4')
    expect(FamilyEngine.upcomingEvents([...events, { ...events[0]!, id: 'old', date: localDate(2026, 11, 1) }], today)).toHaveLength(4)
  })
})
