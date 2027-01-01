// Sample planner for the dev server (`/?seed`). Everything is placed relative to the given moment,
// so the plan looks the same whenever it is seeded: a few tasks done earlier today, one tracked
// right now, the rest of the day ahead, period tasks with subtask trees, and a month of history
// for the statistics screen.
import {
  DEFAULT_SETTINGS,
  MINUTES_PER_DAY,
  Periods,
  dateOf,
  makeTask,
  minuteOfDayAt,
  plusDays,
  plusMonths,
  type DayOverride,
  type Importance,
  type LocalDate,
  type NewTask,
  type Task,
  type TaskTemplate,
  type TemplateItem,
  type TimeEntry,
  type TimeZone,
  type TrackingSession,
} from '../domain'
import type { PlannerData } from '../data/plannerData'

const DAY_MS = 86_400_000
const MINUTE_MS = 60_000
const HISTORY_DAYS = 28

/** What a usual past day looked like; history repeats it with some days skipped or failed. */
const ROUTINE: readonly { title: string; importance: Importance; start: number; duration: number }[] = [
  { title: 'Зарядка', importance: 'NORMAL', start: 7 * 60 + 30, duration: 20 },
  { title: 'Глубокая работа', importance: 'IMPORTANT', start: 9 * 60 + 30, duration: 120 },
  { title: 'Почта и мессенджеры', importance: 'UNIMPORTANT', start: 12 * 60, duration: 30 },
  { title: 'Встреча с командой', importance: 'NORMAL', start: 14 * 60, duration: 60 },
  { title: 'Английский', importance: 'NORMAL', start: 19 * 60, duration: 45 },
  { title: 'Чтение', importance: 'UNIMPORTANT', start: 21 * 60 + 30, duration: 30 },
]

export function buildSeedData({ nowMillis, timeZone }: { nowMillis: number; timeZone: TimeZone }): PlannerData {
  const today = dateOf(nowMillis, timeZone)
  const nowMinute = minuteOfDayAt(nowMillis, timeZone)
  // Snapped to the 5-minute grid that the editor and dragging use.
  const anchor = nowMinute - (nowMinute % 5)
  // Local midnight. On a day with a DST switch it is an hour off, which only shifts seeded
  // session timestamps; history slots lie between 07:30 and 22:00, so no session changes its day.
  const midnight = nowMillis - (nowMillis % MINUTE_MS) - nowMinute * MINUTE_MS
  const at = (dayOffset: number, minute: number) => midnight + dayOffset * DAY_MS + minute * MINUTE_MS

  const tasks: Task[] = []
  const sessions: TrackingSession[] = []
  const entries: TimeEntry[] = []
  let counter = 0
  // Stable ids make two seeds easy to compare; nothing else in the data can collide with them.
  const nextId = () => `seed-${++counter}`
  const createdBase = at(-HISTORY_DAYS - 1, 0)

  const add = (fields: Omit<NewTask, 'id'>): Task => {
    const id = nextId()
    // Sibling order in the tree follows creation time, so it matches the order written here.
    const task = makeTask({ createdAtMillis: createdBase + counter, ...fields, id })
    tasks.push(task)
    return task
  }

  const slot = (dayOffset: number, startMinute: number, durationMinutes: number) => {
    const date = plusDays(today, dayOffset)
    return { dueDate: date, scheduledDate: date, startMinute, durationMinutes }
  }

  // Close to midnight the plan around now does not fit into the day; slots are squeezed to its edge.
  const todaySlot = (offset: number, durationMinutes: number) =>
    slot(0, clamp(anchor + offset, 0, MINUTES_PER_DAY - durationMinutes), durationMinutes)

  const manual = (task: Task, minutes: number, date: LocalDate) => {
    entries.push({ id: nextId(), taskId: task.id, minutes, date, source: 'MANUAL' })
  }

  // Stopping the timer leaves a finished session and a tracked entry; seeded tracking does the same.
  const track = (task: Task, minutes: number, dayOffset: number) => {
    const startedAt = at(dayOffset, task.startMinute ?? 0)
    // A slot squeezed near midnight may start later than now; its time is then entered by hand.
    const tracked = Math.min(minutes, Math.floor((nowMillis - startedAt) / MINUTE_MS))
    if (tracked <= 0) return manual(task, minutes, plusDays(today, dayOffset))
    sessions.push({
      id: nextId(),
      taskId: task.id,
      startedAtMillis: startedAt,
      endedAtMillis: startedAt + tracked * MINUTE_MS,
    })
    entries.push({ id: nextId(), taskId: task.id, minutes: tracked, date: dateOf(startedAt, timeZone), source: 'TRACKING' })
  }

  // History: completed days give the statistics something to count; skipped and failed slots vary it.
  for (let day = HISTORY_DAYS; day >= 1; day -= 1) {
    ROUTINE.forEach((item, index) => {
      // A fixed pattern instead of Math.random keeps every seed identical.
      const roll = (day * 7 + index * 5) % 11
      if (roll === 0) return
      const notDone = roll === 1
      const task = add({
        title: item.title,
        importance: item.importance,
        ...slot(-day, item.start, item.duration),
        completed: !notDone,
        notDone,
      })
      if (notDone) return
      const minutes = Math.max(item.duration + (roll - 6) * 4, 5)
      if (roll % 3 === 0) manual(task, minutes, plusDays(today, -day))
      else track(task, minutes, -day)
    })
  }

  // Today, earlier: done, tracked, and one marked as not done.
  const exercise = add({ title: 'Зарядка', ...todaySlot(-200, 20), completed: true })
  track(exercise, 22, 0)
  const mail = add({ title: 'Почта и мессенджеры', importance: 'UNIMPORTANT', ...todaySlot(-170, 25), completed: true })
  manual(mail, 20, today)
  const report = add({ title: 'Глубокая работа над отчётом', importance: 'IMPORTANT', ...todaySlot(-140, 75), completed: true })
  track(report, 85, 0)
  add({ title: 'Созвон с подрядчиком', ...todaySlot(-60, 30), notDone: true })

  // Today, now: the timer has been running for a while.
  const review = add({ title: 'Код-ревью', importance: 'IMPORTANT', ...todaySlot(-20, 50) })
  sessions.push({
    id: nextId(),
    taskId: review.id,
    startedAtMillis: Math.max(nowMillis - 18 * MINUTE_MS, at(0, review.startMinute ?? 0)),
    endedAtMillis: null,
  })

  // Today, ahead.
  add({ title: 'Обед', importance: 'UNIMPORTANT', ...todaySlot(45, 45) })
  // Rollover moves only the scheduled date, so the due date still says yesterday.
  add({ title: 'Разобрать документы', ...todaySlot(105, 45), dueDate: plusDays(today, -1), rolledOver: true })
  // Overlaps the previous task on purpose: overlapping tasks are drawn side by side.
  add({ title: 'Прогулка', ...todaySlot(120, 40) })
  add({ title: 'Чтение перед сном', importance: 'UNIMPORTANT', ...todaySlot(180, 30) })

  // A day task without a time slot, with subtasks as the editor creates them (unscheduled).
  const weekend = add({ title: 'Подготовиться к выходным', dueDate: today })
  const gift = add({ title: 'Купить подарок', parentId: weekend.id, dueDate: today, completed: true })
  manual(gift, 40, today)
  add({ title: 'Забронировать столик', parentId: weekend.id, dueDate: today })

  add({ title: 'Планёрка', importance: 'IMPORTANT', ...slot(1, 10 * 60, 60) })
  add({ title: 'Спортзал', ...slot(1, 18 * 60 + 30, 90) })

  // Period tasks are due at the end of the current week, month and year. Their done parts were
  // worked on in past days, so today's statistics stay about today's plan.
  const weekEnd = Periods.range('WEEK', today).endInclusive
  const talk = add({ title: 'Подготовить презентацию', importance: 'IMPORTANT', horizon: 'WEEK', dueDate: weekEnd })
  const facts = add({ title: 'Собрать данные', parentId: talk.id, horizon: 'WEEK', dueDate: weekEnd, completed: true })
  manual(facts, 90, plusDays(today, -2))
  const slides = add({ title: 'Сделать слайды', parentId: talk.id, horizon: 'WEEK', dueDate: weekEnd })
  const intro = add({ title: 'Введение', parentId: slides.id, horizon: 'WEEK', dueDate: weekEnd, completed: true })
  manual(intro, 45, plusDays(today, -1))
  add({ title: 'Результаты', parentId: slides.id, horizon: 'WEEK', dueDate: weekEnd })
  add({ title: 'Отрепетировать', parentId: talk.id, horizon: 'WEEK', dueDate: weekEnd })
  add({ title: 'Разобрать фотографии', importance: 'UNIMPORTANT', horizon: 'WEEK', dueDate: weekEnd })

  const monthEnd = Periods.range('MONTH', today).endInclusive
  const book = add({ title: 'Прочитать книгу', horizon: 'MONTH', dueDate: monthEnd })
  const firstPart = add({ title: 'Главы 1–5', parentId: book.id, horizon: 'MONTH', dueDate: monthEnd, completed: true })
  manual(firstPart, 120, plusDays(today, -3))
  add({ title: 'Главы 6–10', parentId: book.id, horizon: 'MONTH', dueDate: monthEnd })
  add({ title: 'Главы 11–15', parentId: book.id, horizon: 'MONTH', dueDate: monthEnd })
  const bills = add({ title: 'Оплатить счета', horizon: 'MONTH', dueDate: monthEnd, completed: true })
  manual(bills, 15, plusDays(today, -4))

  const yearEnd = Periods.range('YEAR', today).endInclusive
  const english = add({ title: 'Английский до уровня B2', importance: 'IMPORTANT', horizon: 'YEAR', dueDate: yearEnd })
  const grammar = add({ title: 'Курс грамматики', parentId: english.id, horizon: 'YEAR', dueDate: yearEnd, completed: true })
  manual(grammar, 60, plusDays(today, -6))
  add({ title: 'Разговорный клуб', parentId: english.id, horizon: 'YEAR', dueDate: yearEnd })
  add({ title: 'Пробный тест', parentId: english.id, horizon: 'YEAR', dueDate: yearEnd })
  add({ title: 'Отпуск в горах', horizon: 'YEAR', dueDate: yearEnd })

  const templates: TaskTemplate[] = [
    {
      id: nextId(),
      name: 'Утро',
      items: [item('Зарядка', 'NORMAL', 7 * 60 + 30, 20), item('Душ', 'UNIMPORTANT', 7 * 60 + 50, 15), item('Завтрак', 'NORMAL', 8 * 60 + 5, 25)],
    },
    {
      id: nextId(),
      name: 'Рабочий день',
      items: [
        item('Рабочий день', 'IMPORTANT', null, 0, [
          item('Почта', 'UNIMPORTANT', 9 * 60, 30),
          item('Глубокая работа', 'IMPORTANT', 9 * 60 + 30, 120),
          item('Обед', 'NORMAL', 13 * 60, 60),
        ]),
      ],
    },
  ]

  const blogPosts = [
    {
      id: 'seed-blog-1',
      title: 'Как я собрала недельный обзор',
      status: 'PUBLISHED' as const,
      tags: ['продуктивность', 'планирование'],
      deadline: today,
      publishedAt: today,
      wordCount: 1200,
      url: 'https://example.com/blog/weekly-review',
      views: 840,
      readRate: 62,
      checklist: [],
    },
    {
      id: 'seed-blog-2',
      title: 'Три привычки для спокойного утра',
      status: 'PUBLISHED' as const,
      tags: ['привычки'],
      deadline: plusDays(today, -6),
      publishedAt: plusDays(today, -6),
      wordCount: 900,
      url: 'https://example.com/blog/morning-habits',
      views: 520,
      readRate: 48,
      checklist: [],
    },
    {
      id: 'seed-blog-3',
      title: 'Почему офлайн-планировщик',
      status: 'PUBLISHED' as const,
      tags: ['продуктивность', 'pwa'],
      deadline: plusDays(today, -13),
      publishedAt: plusDays(today, -13),
      wordCount: 1500,
      url: 'https://example.com/blog/offline-planner',
      views: 1300,
      readRate: 71,
      checklist: [],
    },
    {
      id: 'seed-blog-4',
      title: 'Итоги прошлого месяца',
      status: 'PUBLISHED' as const,
      tags: ['итоги'],
      deadline: plusDays(today, -35),
      publishedAt: plusDays(today, -35),
      wordCount: 1100,
      url: 'https://example.com/blog/month-summary',
      views: 610,
      readRate: 55,
      checklist: [],
    },
    {
      id: 'seed-blog-5',
      title: 'Чек-лист для запуска пет-проекта',
      status: 'MONTAGE' as const,
      checklist: [
        { id: 'seed-check-1', title: 'Написать текст', done: true },
        { id: 'seed-check-2', title: 'Собрать обложку', done: false },
      ],
      tags: ['запуск', 'чек-лист'],
      deadline: plusDays(today, 2),
      publishedAt: null,
      wordCount: 700,
      url: '',
      views: 0,
      readRate: 0,
    },
    {
      id: 'seed-blog-6',
      title: 'Что я поняла за год ведения блога',
      status: 'MONTAGE' as const,
      checklist: [
        { id: 'seed-check-3', title: 'Вычитать текст', done: true },
        { id: 'seed-check-4', title: 'Подобрать иллюстрации', done: false },
      ],
      tags: ['итоги'],
      deadline: plusDays(today, 6),
      publishedAt: null,
      wordCount: 450,
      url: '',
      views: 0,
      readRate: 0,
    },
    {
      id: 'seed-blog-7',
      title: 'Обзор приложений для семейного бюджета',
      status: 'IDEA' as const,
      tags: ['обзор', 'семья'],
      deadline: null,
      publishedAt: null,
      wordCount: 0,
      url: '',
      views: 0,
      readRate: 0,
      checklist: [],
    },
    {
      id: 'seed-blog-8',
      title: 'Как организовать быт с котами',
      status: 'IDEA' as const,
      tags: ['быт', 'коты'],
      deadline: plusDays(today, 10),
      publishedAt: null,
      wordCount: 0,
      url: '',
      views: 0,
      readRate: 0,
      checklist: [],
    },
    {
      id: 'seed-blog-9',
      title: 'Ритуалы, которые нас сближают',
      status: 'IDEA' as const,
      tags: ['отношения'],
      deadline: null,
      publishedAt: null,
      wordCount: 0,
      url: '',
      views: 0,
      readRate: 0,
      checklist: [],
    },
  ]

  return {
    tasks,
    sessions,
    entries,
    templates,
    schedules: [],
    diaryEntries: [],
    dayMoods: [],
    workouts: [],
    settings: DEFAULT_SETTINGS,
    dayOverrides: todayOverride(tasks, today),
    blogPosts,
    blogGoals: [
      { id: 'seed-goal-week', period: 'WEEK' as const, target: 2 },
      { id: 'seed-goal-month', period: 'MONTH' as const, target: 8 },
    ],
    budgetItems: [
      { id: 'seed-budget-1', category: 'GROCERIES' as const, title: 'Продукты на месяц', planned: 15000, actual: 9200, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-2', category: 'HOUSING' as const, title: 'Жильё и коммуналка', planned: 12000, actual: 12000, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-3', category: 'TRANSPORT' as const, title: 'Транспорт', planned: 4000, actual: 2300, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-4', category: 'HEALTH' as const, title: 'Здоровье', planned: 3000, actual: 900, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-5', category: 'ENTERTAINMENT' as const, title: 'Развлечения', planned: 5000, actual: 1800, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-6', category: 'CATS' as const, title: 'Коты', planned: 3500, actual: 2100, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-7', category: 'SAVINGS' as const, title: 'Накопления', planned: 10000, actual: 5000, date: today, type: 'EXPENSE' as const },
      { id: 'seed-budget-8', category: 'HOUSING' as const, title: 'Квартплата', planned: 6500, actual: 0, date: plusDays(today, 3), type: 'PAYMENT' as const },
      { id: 'seed-budget-9', category: 'HOUSING' as const, title: 'Интернет', planned: 700, actual: 0, date: plusDays(today, 1), type: 'PAYMENT' as const },
      { id: 'seed-budget-10', category: 'CATS' as const, title: 'Корм и наполнитель', planned: 1800, actual: 0, date: plusDays(today, 5), type: 'PAYMENT' as const },
    ],
    healthEvents: [
      { id: 'seed-health-1', subject: 'Кот Барсик', type: 'VACCINATION' as const, dueDate: plusDays(today, 12), recurrence: 'YEARLY' as const, status: 'PLANNED' as const, notes: 'Ревакцинация' },
      { id: 'seed-health-2', subject: 'Я', type: 'CHECKUP' as const, dueDate: plusDays(today, 20), recurrence: 'YEARLY' as const, status: 'PLANNED' as const, notes: 'Общий анализ крови' },
      { id: 'seed-health-3', subject: 'Мама', type: 'MEDICATION' as const, dueDate: plusDays(today, -2), recurrence: 'MONTHLY' as const, status: 'PLANNED' as const, notes: 'Купить таблетки' },
      { id: 'seed-health-4', subject: 'Кот Муся', type: 'DOCTOR' as const, dueDate: plusDays(today, 4), recurrence: 'NONE' as const, status: 'PLANNED' as const, notes: 'Осмотр' },
      { id: 'seed-health-5', subject: 'Документы', type: 'DOCUMENT' as const, dueDate: plusDays(today, 30), recurrence: 'NONE' as const, status: 'PLANNED' as const, notes: 'Полис' },
    ],
    petVaccinations: [
      { id: 'seed-vet-1', pet: 'Барсик', vaccine: 'Комплексная вакцина', dueDate: plusDays(today, 12), doneDate: null, nextDue: plusMonths(today, 12) },
      { id: 'seed-vet-2', pet: 'Муся', vaccine: 'Бешенство', dueDate: plusDays(today, -30), doneDate: plusDays(today, -30), nextDue: plusMonths(today, 11) },
    ],
    relationshipCheckins: [
      {
        id: 'seed-checkin-1',
        date: today,
        mood: 4,
        gratitude: 'Вечером вместе приготовили ужин',
        improvement: 'Больше времени без телефонов',
        plan: 'В субботу прогулка в парке',
        rituals: ['Совместный ужин', 'Планы на неделю'],
      },
      {
        id: 'seed-checkin-2',
        date: plusDays(today, -7),
        mood: 5,
        gratitude: 'Поддержала в сложный день',
        improvement: 'Чаще гулять вдвоём',
        plan: 'Свидание в пятницу',
        rituals: ['Свидание', 'Прогулка', 'Планы на неделю'],
      },
      {
        id: 'seed-checkin-3',
        date: plusDays(today, -14),
        mood: 3,
        gratitude: 'Разобрали быт вместе',
        improvement: 'Не откладывать разговоры',
        plan: 'Распределить дела на неделю',
        rituals: ['Распределение бытовых задач'],
      },
      {
        id: 'seed-checkin-4',
        date: plusDays(today, -21),
        mood: 4,
        gratitude: 'Хорошая поездка за город',
        improvement: 'Планировать отдых заранее',
        plan: 'Ужин без телевизора',
        rituals: ['Совместный ужин', 'Прогулка'],
      },
    ],
    chores: [
      { id: 'seed-chore-1', title: 'Вынести мусор', assignee: 'Андрей', due: today, recurrence: 'DAILY' as const, status: 'TODO' as const },
      { id: 'seed-chore-2', title: 'Купить продукты', assignee: 'Таня', due: plusDays(today, 1), recurrence: 'WEEKLY' as const, status: 'TODO' as const },
      { id: 'seed-chore-3', title: 'Пылесос', assignee: 'Андрей', due: plusDays(today, -1), recurrence: 'WEEKLY' as const, status: 'TODO' as const },
      { id: 'seed-chore-4', title: 'Погладить бельё', assignee: 'Таня', due: plusDays(today, 2), recurrence: 'WEEKLY' as const, status: 'TODO' as const },
      { id: 'seed-chore-5', title: 'Помыть котов', assignee: 'Андрей', due: plusDays(today, 4), recurrence: 'MONTHLY' as const, status: 'TODO' as const },
      { id: 'seed-chore-6', title: 'Полить цветы', assignee: 'Таня', due: plusDays(today, 5), recurrence: 'WEEKLY' as const, status: 'DONE' as const },
    ],
    shoppingItems: [
      { id: 'seed-shop-1', title: 'Молоко', done: false },
      { id: 'seed-shop-2', title: 'Корм для котов', done: false },
      { id: 'seed-shop-3', title: 'Хлеб', done: true },
      { id: 'seed-shop-4', title: 'Овощи', done: false },
    ],
    familyEvents: [
      { id: 'seed-event-1', title: 'День рождения бабушки', date: plusDays(today, 5), time: '18:00', participants: ['Таня', 'Андрей', 'Мама'], reminder: 'DAY_BEFORE' as const },
      { id: 'seed-event-2', title: 'Визит к стоматологу', date: plusDays(today, 2), time: '10:30', participants: ['Андрей'], reminder: 'DAY_BEFORE' as const },
      { id: 'seed-event-3', title: 'Поездка на выходные', date: plusDays(today, 9), time: '08:00', participants: ['Таня', 'Андрей'], reminder: 'DAY_BEFORE' as const },
      { id: 'seed-event-4', title: 'Семейный ужин', date: today, time: '19:30', participants: ['Таня', 'Андрей'], reminder: 'SAME_DAY' as const },
    ],
  }
}

/** Early in the morning or late at night today's plan reaches past the usual waking hours. */
function todayOverride(tasks: readonly Task[], today: LocalDate): DayOverride[] {
  const slots = tasks.filter((t) => t.scheduledDate === today && t.startMinute !== null)
  const first = Math.min(...slots.map((t) => t.startMinute ?? 0))
  const last = Math.max(...slots.map((t) => (t.startMinute ?? 0) + t.durationMinutes))
  const wake = Math.min(DEFAULT_SETTINGS.wakeMinute, Math.floor(first / 60) * 60)
  const sleep = Math.max(DEFAULT_SETTINGS.sleepMinute, Math.ceil(last / 60) * 60)
  if (wake === DEFAULT_SETTINGS.wakeMinute && sleep === DEFAULT_SETTINGS.sleepMinute) return []
  return [{ date: today, wakeMinute: wake, sleepMinute: sleep }]
}

function item(
  title: string,
  importance: Importance,
  startMinute: number | null,
  durationMinutes: number,
  children: TemplateItem[] = [],
): TemplateItem {
  return { title, importance, startMinute, durationMinutes, children }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}
