import { useCallback, useEffect, useState } from 'react'
import { parseLocalDate, plusDays, type LocalDate } from '../domain'
import { Field, Sheet } from './components'
import { Check, DayIcon, Subtask } from './icons'

export interface TaskSelection {
  active: boolean
  selectedIds: ReadonlySet<string>
  start: (taskId: string) => void
  toggle: (taskId: string) => void
  clear: () => void
}

export function useTaskSelection(resetKey: string): TaskSelection {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    setSelectedIds(new Set())
  }, [resetKey])

  const start = useCallback((taskId: string) => setSelectedIds(new Set([taskId])), [])
  const toggle = useCallback((taskId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(taskId)) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }, [])
  const clear = useCallback(() => setSelectedIds(new Set()), [])

  return { active: selectedIds.size > 0, selectedIds, start, toggle, clear }
}

export function SelectionBar({
  count,
  onComplete,
  onMove,
  onMerge,
  onCancel,
}: {
  count: number
  onComplete: () => void
  onMove: () => void
  onMerge: () => void
  onCancel: () => void
}) {
  return (
    <div className="selection-bar" role="region" aria-label="Выбранные задачи">
      <div className="selection-bar__row">
        <span className="selection-bar__count">Выбрано: {count}</span>
        <button type="button" className="text-button" onClick={onCancel}>
          Отмена
        </button>
      </div>
      <div className="selection-bar__actions">
        <button type="button" className="button button--success" onClick={onComplete}>
          <Check size={17} /> Выполнить
        </button>
        <button type="button" className="button" onClick={onMove}>
          <DayIcon size={17} /> Перенести
        </button>
        <button type="button" className="button" onClick={onMerge}>
          <Subtask size={17} /> Объединить
        </button>
      </div>
    </div>
  )
}

export function MoveTasksDialog({
  count,
  today,
  onClose,
  onMove,
}: {
  count: number
  today: LocalDate
  onClose: () => void
  onMove: (date: LocalDate) => void
}) {
  const tomorrow = plusDays(today, 1)
  const [date, setDate] = useState(tomorrow)
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (parseLocalDate(date) === null) return setError('Укажите дату')
    onMove(date)
  }

  return (
    <Sheet
      open
      title="Перенести задачи"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button type="button" className="button button--primary" onClick={submit}>
            Перенести
          </button>
        </>
      }
    >
      <p className="sheet__text">Выбранных задач: {count}. Выберите день.</p>
      <div className="chips">
        <button
          type="button"
          className={date === tomorrow ? 'chip is-active' : 'chip'}
          onClick={() => {
            setDate(tomorrow)
            setError(null)
          }}
        >
          Завтра
        </button>
      </div>
      <Field label="Дата" error={error}>
        <input
          className="input"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value)
            setError(null)
          }}
        />
      </Field>
    </Sheet>
  )
}
