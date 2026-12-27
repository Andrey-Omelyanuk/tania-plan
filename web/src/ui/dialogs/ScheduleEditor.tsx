import { useState } from 'react'
import {
  MINUTES_PER_DAY,
  REPEAT_FREQUENCIES,
  dateParts,
  formatMinuteOfDay,
  isoDayOfWeek,
  type Importance,
  type LocalDate,
  type RepeatFrequency,
  type ScheduleRule,
} from '../../domain'
import { IMPORTANCES } from '../../domain'
import { newId } from '../../data/ids'
import { Field, Segmented, Sheet } from '../components'
import { IMPORTANCE_LABEL, REPEAT_LABEL, parseTime } from '../format'

const QUICK_DURATIONS = [15, 30, 45, 60, 90, 120]
const WEEKDAYS: ReadonlyArray<readonly [number, string]> = [
  [1, 'Пн'],
  [2, 'Вт'],
  [3, 'Ср'],
  [4, 'Чт'],
  [5, 'Пт'],
  [6, 'Сб'],
  [7, 'Вс'],
]

export function ScheduleEditor({
  rule,
  today,
  onClose,
  onSave,
}: {
  rule: ScheduleRule | null
  today: LocalDate
  onClose: () => void
  onSave: (rule: ScheduleRule) => void
}) {
  const [title, setTitle] = useState(rule?.title ?? '')
  const [importance, setImportance] = useState<Importance>(rule?.importance ?? 'NORMAL')
  const [frequency, setFrequency] = useState<RepeatFrequency>(rule?.frequency ?? 'DAILY')
  const [interval, setInterval] = useState(String(rule?.interval ?? 1))
  const [weekdays, setWeekdays] = useState<number[]>(
    rule && rule.weekdays.length > 0 ? rule.weekdays : [isoDayOfWeek(today)],
  )
  const [dayOfMonth, setDayOfMonth] = useState(String(rule?.dayOfMonth ?? dateParts(today).day))
  const [timed, setTimed] = useState(rule !== null && rule.startMinute !== null && rule.durationMinutes > 0)
  const [start, setStart] = useState(formatMinuteOfDay(rule?.startMinute ?? 9 * 60))
  const [duration, setDuration] = useState(String(rule && rule.durationMinutes > 0 ? rule.durationMinutes : 30))
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!title.trim()) return setError('Введите название')
    const every = Number(interval)
    if (!Number.isInteger(every) || every < 1) return setError('Интервал должен быть целым числом больше нуля')
    if (frequency === 'WEEKLY' && weekdays.length === 0) return setError('Выберите хотя бы один день недели')

    let day: number | null = null
    if (frequency === 'MONTHLY') {
      day = Number(dayOfMonth)
      if (!Number.isInteger(day) || day < 1 || day > 31) return setError('День месяца должен быть от 1 до 31')
    }

    let startMinute: number | null = null
    let durationMinutes = 0
    if (timed) {
      const parsed = parseTime(start)
      const minutes = Number(duration)
      if (parsed === null) return setError('Укажите время начала')
      if (!Number.isInteger(minutes) || minutes <= 0) return setError('Длительность должна быть больше нуля')
      if (parsed + minutes > MINUTES_PER_DAY) return setError('Задача не должна выходить за сутки')
      startMinute = parsed
      durationMinutes = minutes
    }

    onSave({
      id: rule?.id ?? newId(),
      title: title.trim(),
      importance,
      startMinute,
      durationMinutes,
      frequency,
      interval: every,
      weekdays: frequency === 'WEEKLY' ? [...weekdays].sort((a, b) => a - b) : [],
      dayOfMonth: day,
      anchorDate: rule?.anchorDate ?? today,
      enabled: rule?.enabled ?? true,
      lastGeneratedDate: rule?.lastGeneratedDate ?? null,
      createdAtMillis: rule?.createdAtMillis ?? Date.now(),
    })
  }

  const unit = frequency === 'DAILY' ? 'дней' : frequency === 'WEEKLY' ? 'недель' : 'месяцев'

  return (
    <Sheet
      open
      title={rule ? 'Изменить расписание' : 'Новое расписание'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button type="button" className="button button--primary" onClick={submit}>
            Сохранить
          </button>
        </>
      }
    >
      <div className="form">
        <Field label="Название">
          <input className="input" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>

        <div className="field">
          <span className="field__label">Важность</span>
          <Segmented
            label="Важность"
            options={IMPORTANCES.map((item) => [item, IMPORTANCE_LABEL[item]] as const)}
            value={importance}
            onChange={setImportance}
          />
        </div>

        <div className="field">
          <span className="field__label">Повторение</span>
          <Segmented
            label="Повторение"
            options={REPEAT_FREQUENCIES.map((item) => [item, REPEAT_LABEL[item]] as const)}
            value={frequency}
            onChange={setFrequency}
          />
        </div>

        <Field label="Интервал">
          <div className="row-fields schedule-editor__interval">
            <span>Каждые</span>
            <input
              className="input"
              inputMode="numeric"
              aria-label="Интервал"
              value={interval}
              onChange={(event) => setInterval(event.target.value.replace(/[^\d]/g, ''))}
            />
            <span>{unit}</span>
          </div>
        </Field>

        {frequency === 'WEEKLY' && (
          <div className="field">
            <span className="field__label">Дни недели</span>
            <div className="chips" role="group" aria-label="Дни недели">
              {WEEKDAYS.map(([day, name]) => (
                <button
                  type="button"
                  key={day}
                  className={weekdays.includes(day) ? 'chip is-active' : 'chip'}
                  aria-pressed={weekdays.includes(day)}
                  onClick={() =>
                    setWeekdays((current) =>
                      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
                    )
                  }
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {frequency === 'MONTHLY' && (
          <Field label="День месяца">
            <input
              className="input"
              inputMode="numeric"
              value={dayOfMonth}
              onChange={(event) => setDayOfMonth(event.target.value.replace(/[^\d]/g, ''))}
            />
          </Field>
        )}

        <label className="switch">
          <span>Поставить на время</span>
          <input type="checkbox" role="switch" checked={timed} onChange={(event) => setTimed(event.target.checked)} />
          <span className="switch__track" aria-hidden="true" />
        </label>

        {timed && (
          <>
            <div className="row-fields">
              <Field label="Начало">
                <input className="input" type="time" value={start} onChange={(event) => setStart(event.target.value)} />
              </Field>
              <Field label="Минут">
                <input
                  className="input"
                  inputMode="numeric"
                  value={duration}
                  onChange={(event) => setDuration(event.target.value.replace(/[^\d]/g, ''))}
                />
              </Field>
            </div>
            <div className="chips">
              {QUICK_DURATIONS.map((minutes) => (
                <button
                  type="button"
                  key={minutes}
                  className={String(minutes) === duration ? 'chip is-active' : 'chip'}
                  onClick={() => setDuration(String(minutes))}
                >
                  {minutes < 60 ? `${minutes} мин` : minutes % 60 === 0 ? `${minutes / 60} ч` : `${Math.floor(minutes / 60)} ч ${minutes % 60}`}
                </button>
              ))}
            </div>
          </>
        )}

        {error && (
          <div className="form__error" role="alert">
            {error}
          </div>
        )}
      </div>
    </Sheet>
  )
}
