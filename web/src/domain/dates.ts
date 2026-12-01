// Calendar dates are ISO strings ("2026-11-09"), the same text the Android version stored in
// planner.json. ISO strings also compare correctly with < and >, so no date library is needed.
export type LocalDate = string

/** IANA zone name, e.g. "Europe/Moscow" or "UTC". */
export type TimeZone = string

const DAY_MS = 86_400_000
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function localDate(year: number, month: number, day: number): LocalDate {
  return fromUtcMillis(Date.UTC(year, month - 1, day))
}

export function parseLocalDate(value: string | null | undefined): LocalDate | null {
  if (value == null) return null
  const match = ISO_DATE.exec(value)
  if (!match) return null
  const [, y, m, d] = match
  const normalized = localDate(Number(y), Number(m), Number(d))
  // Rejects impossible dates such as 2026-02-30 instead of silently rolling them over.
  return normalized === value ? normalized : null
}

export function dateParts(date: LocalDate): { year: number; month: number; day: number } {
  const [y, m, d] = date.split('-')
  return { year: Number(y), month: Number(m), day: Number(d) }
}

export function plusDays(date: LocalDate, days: number): LocalDate {
  return fromUtcMillis(toUtcMillis(date) + days * DAY_MS)
}

export function plusMonths(date: LocalDate, months: number): LocalDate {
  const { year, month, day } = dateParts(date)
  const targetMonthIndex = month - 1 + months
  const lastDay = new Date(Date.UTC(year, targetMonthIndex + 1, 0)).getUTCDate()
  return fromUtcMillis(Date.UTC(year, targetMonthIndex, Math.min(day, lastDay)))
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtcMillis(to) - toUtcMillis(from)) / DAY_MS)
}

/** 1 = Monday … 7 = Sunday. */
export function isoDayOfWeek(date: LocalDate): number {
  const day = new Date(toUtcMillis(date)).getUTCDay()
  return day === 0 ? 7 : day
}

export function minDate(dates: Iterable<LocalDate>): LocalDate | null {
  let result: LocalDate | null = null
  for (const date of dates) {
    if (result === null || date < result) result = date
  }
  return result
}

export interface LocalDateTime {
  date: LocalDate
  hour: number
  minute: number
}

const formatters = new Map<TimeZone, Intl.DateTimeFormat>()

function formatterFor(timeZone: TimeZone): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

export function toLocalDateTime(epochMillis: number, timeZone: TimeZone): LocalDateTime {
  const parts: Record<string, string> = {}
  for (const part of formatterFor(timeZone).formatToParts(new Date(epochMillis))) {
    parts[part.type] = part.value
  }
  return {
    date: localDate(Number(parts.year), Number(parts.month), Number(parts.day)),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  }
}

export function dateOf(epochMillis: number, timeZone: TimeZone): LocalDate {
  return toLocalDateTime(epochMillis, timeZone).date
}

export function minuteOfDayAt(epochMillis: number, timeZone: TimeZone): number {
  const local = toLocalDateTime(epochMillis, timeZone)
  return local.hour * 60 + local.minute
}

export function systemTimeZone(): TimeZone {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

function toUtcMillis(date: LocalDate): number {
  const { year, month, day } = dateParts(date)
  return Date.UTC(year, month - 1, day)
}

function fromUtcMillis(millis: number): LocalDate {
  const d = new Date(millis)
  const y = String(d.getUTCFullYear()).padStart(4, '0')
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
