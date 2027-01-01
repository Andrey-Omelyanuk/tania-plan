import {
  IMPORTANCE_COEFFICIENT,
  Periods,
  dateParts,
  daysBetween,
  formatMinuteOfDay,
  isoDayOfWeek,
  plusDays,
  plusMonths,
  type Horizon,
  type Importance,
  type LocalDate,
  type PeriodType,
  type RepeatFrequency,
  type ScheduleRule,
  type Task,
} from '../domain'

const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
]
const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]
const WEEKDAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье']
const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function dayMonth(date: LocalDate): string {
  const { day, month } = dateParts(date)
  return `${day} ${MONTHS_GENITIVE[month - 1]}`
}

export function weekday(date: LocalDate): string {
  return WEEKDAYS[isoDayOfWeek(date) - 1]!
}

export function monthName(date: LocalDate): string {
  return MONTHS[dateParts(date).month - 1]!
}

export function weekdayShort(date: LocalDate): string {
  return WEEKDAYS_SHORT[isoDayOfWeek(date) - 1]!
}

export function fullDate(date: LocalDate): string {
  const { year } = dateParts(date)
  return `${dayMonth(date)} ${year}`
}

export function numericDate(date: LocalDate): string {
  const { year, month, day } = dateParts(date)
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}`
}

export function relativeDayName(date: LocalDate, today: LocalDate): string | null {
  if (date === today) return 'Сегодня'
  if (date === plusDays(today, 1)) return 'Завтра'
  if (date === plusDays(today, -1)) return 'Вчера'
  return null
}

// The date is shared by all screens, so a step back on the year view carries over to the day view;
// without the year, 5 December of last year would look like today with an empty plan.
export function periodLabel(date: LocalDate, period: PeriodType, today: LocalDate): string {
  const currentYear = dateParts(today).year
  switch (period) {
    case 'DAY': {
      const { year } = dateParts(date)
      return `${year === currentYear ? dayMonth(date) : fullDate(date)}, ${weekday(date)}`
    }
    case 'WEEK': {
      const { start, endInclusive } = Periods.range('WEEK', date)
      const s = dateParts(start)
      const e = dateParts(endInclusive)
      const year = e.year === currentYear ? '' : ` ${e.year}`
      if (s.month === e.month) {
        return `${s.day}–${e.day} ${MONTHS_GENITIVE[e.month - 1]}${s.year === e.year ? year : ''}`
      }
      // A week crossing New Year stays short: years would make the label wrap on a phone.
      if (s.year !== e.year) return `${dayMonth(start)} – ${dayMonth(endInclusive)}`
      return `${dayMonth(start)} – ${dayMonth(endInclusive)}${year}`
    }
    case 'MONTH': {
      const { year, month } = dateParts(date)
      return `${MONTHS[month - 1]} ${year}`
    }
    case 'YEAR':
      return String(dateParts(date).year)
  }
}

export function shiftDate(date: LocalDate, period: PeriodType, amount: number): LocalDate {
  switch (period) {
    case 'DAY':
      return plusDays(date, amount)
    case 'WEEK':
      return plusDays(date, amount * 7)
    case 'MONTH':
      return plusMonths(date, amount)
    case 'YEAR':
      return plusMonths(date, amount * 12)
  }
}

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  IMPORTANT: 'Важная',
  NORMAL: 'Обычная',
  UNIMPORTANT: 'Неважная',
  HEALTH: 'ЗОЖ',
}

export function taskAccentColor(task: Pick<Task, 'id' | 'importance'>): string {
  switch (task.importance) {
    case 'IMPORTANT':
      return 'var(--important)'
    case 'UNIMPORTANT':
      return 'var(--unimportant)'
    case 'HEALTH':
      return 'var(--health)'
    case 'NORMAL': {
      const hash = hashString(task.id)
      const hue = hash % 360
      const saturation = 28 + ((hash >>> 9) % 10)
      const lightness = 82 + ((hash >>> 17) % 6)
      return `hsl(${hue} ${saturation}% ${lightness}%)`
    }
  }
}

function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export const HORIZON_LABEL: Record<Horizon, string> = {
  DAY: 'День',
  WEEK: 'Неделя',
  MONTH: 'Месяц',
  YEAR: 'Год',
}

export const PERIOD_LABEL: Record<PeriodType, string> = HORIZON_LABEL

export const REPEAT_LABEL: Record<RepeatFrequency, string> = {
  DAILY: 'Ежедневно',
  WEEKLY: 'Еженедельно',
  MONTHLY: 'Ежемесячно',
}

export function scheduleSummary(rule: ScheduleRule): string {
  let text: string
  switch (rule.frequency) {
    case 'DAILY':
      text =
        rule.interval === 1
          ? 'Ежедневно'
          : `Каждые ${rule.interval} ${plural(rule.interval, 'день', 'дня', 'дней')}`
      break
    case 'WEEKLY': {
      const prefix =
        rule.interval === 1
          ? 'Еженедельно'
          : `Каждые ${rule.interval} ${plural(rule.interval, 'неделю', 'недели', 'недель')}`
      const days = [...rule.weekdays]
        .sort((a, b) => a - b)
        .map((day) => WEEKDAYS_SHORT[day - 1])
        .join(', ')
      text = days ? `${prefix}: ${days}` : prefix
      break
    }
    case 'MONTHLY': {
      const prefix =
        rule.interval === 1
          ? 'Ежемесячно'
          : `Каждые ${rule.interval} ${plural(rule.interval, 'месяц', 'месяца', 'месяцев')}`
      text = rule.dayOfMonth ? `${prefix}, ${rule.dayOfMonth}-го числа` : prefix
      break
    }
  }
  return rule.startMinute !== null && rule.durationMinutes > 0
    ? `${text} · ${formatMinuteOfDay(rule.startMinute)}`
    : text
}

function plural(value: number, one: string, few: string, many: string): string {
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** One readable time format everywhere: 25м, 1ч, 7ч 59м. */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total}м`
  const hours = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? `${hours}ч` : `${hours}ч ${rest}м`
}

export function formatCoefficient(importance: Importance): string {
  return `×${formatPoints(IMPORTANCE_COEFFICIENT[importance])}`
}

/** Human-readable task deadline instead of the old "День до 29 декабря". */
export function formatDeadline(date: LocalDate, today: LocalDate, done = false): string {
  if (done) return `Дедлайн: ${dayMonth(date)}`
  const diff = daysBetween(today, date)
  if (diff === 0) return 'Дедлайн: сегодня'
  if (diff === 1) return 'Дедлайн: завтра'
  if (diff === -1) return 'Дедлайн: вчера'
  if (diff > 1 && diff <= 7) return `Дедлайн: через ${diff} ${plural(diff, 'день', 'дня', 'дней')}`
  if (diff > 7) return `Дедлайн: ${dayMonth(date)}`
  return `Просрочено: ${dayMonth(date)}`
}

export function formatRemaining(date: LocalDate, today: LocalDate): string {
  const diff = daysBetween(today, date)
  if (diff >= 0) return `Осталось: ${diff} ${plural(diff, 'день', 'дня', 'дней')}`
  const late = Math.abs(diff)
  return `Просрочено: ${late} ${plural(late, 'день', 'дня', 'дней')}`
}

export function formatPoints(points: number): string {
  return Number.isInteger(points) ? String(points) : points.toFixed(1).replace('.', ',')
}

export function formatMoney(value: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(Math.round(value))} ₽`
}

export function shortDayMonth(date: LocalDate): string {
  const { day, month } = dateParts(date)
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}`
}

export type DeadlineTone = 'overdue' | 'soon' | 'ok'

/** Only deadlines and overdue dates use the green/yellow/red traffic-light colors. */
export function deadlineTone(
  date: LocalDate | null,
  today: LocalDate,
  done = false,
): DeadlineTone | null {
  if (date === null || done) return null
  if (date < today) return 'overdue'
  if (date <= plusDays(today, 3)) return 'soon'
  return 'ok'
}

export function deadlineClass(date: LocalDate | null, today: LocalDate, done = false): string {
  const tone = deadlineTone(date, today, done)
  return tone ? `deadline deadline--${tone}` : ''
}

export function parseTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

export function pluralTasks(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} задача`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} задачи`
  return `${count} задач`
}
