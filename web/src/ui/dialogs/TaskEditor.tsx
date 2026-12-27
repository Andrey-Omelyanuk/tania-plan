import { useState } from 'react'
import {
  HORIZONS,
  IMPORTANCES,
  MINUTES_PER_DAY,
  formatMinuteOfDay,
  isScheduled,
  parseLocalDate,
  scheduleTask,
  type Horizon,
  type Importance,
  type LocalDate,
  type Task,
} from '../../domain'
import { Field, Segmented, Sheet } from '../components'
import { HORIZON_LABEL, IMPORTANCE_LABEL, parseTime } from '../format'

const QUICK_DURATIONS = [15, 30, 45, 60, 90, 120]

export function TaskEditor({
  task,
  defaultDate,
  suggestedStart,
  onClose,
  onSave,
}: {
  task: Task
  defaultDate: LocalDate
  suggestedStart: number
  onClose: () => void
  onSave: (task: Task) => void
}) {
  const [title, setTitle] = useState(task.title)
  const [importance, setImportance] = useState<Importance>(task.importance)
  const [horizon, setHorizon] = useState<Horizon>(task.horizon)
  const [dueDate, setDueDate] = useState(task.dueDate ?? defaultDate)
  const [scheduled, setScheduled] = useState(isScheduled(task))
  const [scheduledDate, setScheduledDate] = useState(task.scheduledDate ?? defaultDate)
  const [start, setStart] = useState(formatMinuteOfDay(task.startMinute ?? suggestedStart))
  const [duration, setDuration] = useState(String(task.durationMinutes > 0 ? task.durationMinutes : 30))
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!title.trim()) return setError('Введите название')
    const due = parseLocalDate(dueDate)
    if (due === null) return setError('Укажите срок')

    let updated: Task = { ...task, title: title.trim(), importance, horizon, dueDate: due }

    if (scheduled) {
      const date = parseLocalDate(scheduledDate)
      const startMinute = parseTime(start)
      const minutes = Number(duration)
      if (date === null) return setError('Укажите дату')
      if (startMinute === null) return setError('Укажите время начала')
      if (!Number.isInteger(minutes) || minutes <= 0) return setError('Длительность должна быть больше нуля')
      if (startMinute + minutes > MINUTES_PER_DAY) return setError('Задача не должна выходить за сутки')
      updated = scheduleTask(updated, date, startMinute, minutes)
    } else {
      updated = { ...updated, scheduledDate: null, startMinute: null, durationMinutes: 0 }
    }
    onSave(updated)
  }

  return (
    <Sheet
      open
      full
      title="Изменить задачу"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button button--primary" onClick={submit}>
            Сохранить
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Название">
          <input
            className="input"
            value={title}
            enterKeyHint="done"
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>

        <div className="field">
          <span className="field__label">Важность</span>
          <Segmented
            label="Важность"
            options={IMPORTANCES.map((i) => [i, IMPORTANCE_LABEL[i]] as const)}
            value={importance}
            onChange={setImportance}
          />
        </div>

        <div className="field">
          <span className="field__label">Горизонт</span>
          <Segmented
            label="Горизонт"
            options={HORIZONS.map((h) => [h, HORIZON_LABEL[h]] as const)}
            value={horizon}
            onChange={setHorizon}
          />
        </div>

        <Field label="Срок">
          <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>

        <label className="switch">
          <span>Поставить в день на время</span>
          <input type="checkbox" role="switch" checked={scheduled} onChange={(e) => setScheduled(e.target.checked)} />
          <span className="switch__track" aria-hidden="true" />
        </label>

        {scheduled && (
          <>
            <Field label="Дата">
              <input
                className="input"
                type="date"
                aria-label="Дата в сетке"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </Field>
            <div className="row-fields">
              <Field label="Начало">
                <input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label="Минут">
                <input
                  className="input"
                  inputMode="numeric"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value.replace(/[^\d]/g, ''))}
                />
              </Field>
            </div>
            <div className="chips">
              {QUICK_DURATIONS.map((m) => (
                <button
                  type="button"
                  key={m}
                  className={String(m) === duration ? 'chip is-active' : 'chip'}
                  onClick={() => setDuration(String(m))}
                >
                  {m < 60 ? `${m} мин` : m % 60 === 0 ? `${m / 60} ч` : `${Math.floor(m / 60)} ч ${m % 60}`}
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
      </form>
    </Sheet>
  )
}
