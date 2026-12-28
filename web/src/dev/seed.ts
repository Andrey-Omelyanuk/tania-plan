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
