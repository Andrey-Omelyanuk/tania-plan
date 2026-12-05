import { dateParts, isoDayOfWeek, localDate, plusDays, type LocalDate } from './dates'
import { isScheduled, type Task } from './model'
import { Periods } from './periods'

/** Calendars of the periods screen and the task lists their cells open. */
export const PeriodCalendar = {
  /** Monday to Sunday of the week that holds `anchor`. */
  weekDays(anchor: LocalDate): LocalDate[] {
    const { start } = Periods.range('WEEK', anchor)
    return Array.from({ length: 7 }, (_, i) => plusDays(start, i))
  },

  /**
   * The month as rows of seven, Monday first. Days of the neighbouring months are null: an empty
   * cell cannot be mistaken for a day of this month.
   */
  monthGrid(anchor: LocalDate): (LocalDate | null)[][] {
    const { start, endInclusive } = Periods.range('MONTH', anchor)
    const cells: (LocalDate | null)[] = Array.from({ length: isoDayOfWeek(start) - 1 }, () => null)
    for (let day = start; day <= endInclusive; day = plusDays(day, 1)) cells.push(day)
    while (cells.length % 7 !== 0) cells.push(null)
    return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7))
  },

  /** The first day of each month of the year that holds `anchor`. */
  yearMonths(anchor: LocalDate): LocalDate[] {
    const { year } = dateParts(anchor)
    return Array.from({ length: 12 }, (_, i) => localDate(year, i + 1, 1))
  },

  /**
   * What the day screen shows for a date: day tasks due or placed on it, plus longer tasks placed
   * on it at a time.
   */
  dayTasks(tasks: readonly Task[], date: LocalDate): Task[] {
    const dayTasks = new Set(Periods.tasksForHorizon(tasks, 'DAY', date))
    return tasks.filter((t) => dayTasks.has(t) || (isScheduled(t) && t.scheduledDate === date))
  },

  /** What the month tab shows for the month of `anchor`. */
  monthTasks(tasks: readonly Task[], anchor: LocalDate): Task[] {
    return Periods.tasksForHorizon(tasks, 'MONTH', anchor)
  },
}
