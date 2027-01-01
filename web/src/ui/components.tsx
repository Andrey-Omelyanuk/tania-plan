import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import type { Importance, LocalDate, Task } from '../domain'
import { useBackClose } from './backStack'
import {
  HORIZON_LABEL,
  IMPORTANCE_LABEL,
  formatCoefficient,
  formatDeadline,
  formatRemaining,
  taskAccentColor,
} from './format'
import { Check, ChevronLeft, ChevronRight, Close, Plus, Trash, Undo } from './icons'

export function DateNav({
  label,
  hint,
  onPrevious,
  onNext,
  onLabelClick,
}: {
  label: string
  hint?: string | null
  onPrevious: () => void
  onNext: () => void
  onLabelClick?: () => void
}) {
  return (
    <div className="date-nav">
      <button className="icon-button" onClick={onPrevious} aria-label="Назад">
        <ChevronLeft />
      </button>
      <button className="date-nav__label" onClick={onLabelClick} disabled={!onLabelClick}>
        {hint && <span className="date-nav__hint">{hint}</span>}
        <span>{label}</span>
      </button>
      <button className="icon-button" onClick={onNext} aria-label="Вперёд">
        <ChevronRight />
      </button>
    </div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<readonly [T, string]>
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={option}
          // Segmented controls live inside forms; a default "submit" button would save the form.
          type="button"
          role="radio"
          aria-checked={option === value}
          className={option === value ? 'segmented__item is-active' : 'segmented__item'}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** One-line add, like a note: type a title and press Enter. */
export function QuickAdd({
  label,
  placeholder,
  submitLabel,
  onAdd,
  inputId,
}: {
  label: string
  placeholder?: string
  submitLabel: string
  onAdd: (title: string) => void
  inputId?: string
}) {
  const [title, setTitle] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onAdd(trimmed)
    setTitle('')
    inputRef.current?.focus()
  }

  return (
    <form className="quick-add" onSubmit={submit}>
      <input
        ref={inputRef}
        id={inputId}
        className="input quick-add__input"
        value={title}
        placeholder={placeholder ?? label}
        aria-label={label}
        enterKeyHint="done"
        onChange={(event) => setTitle(event.target.value)}
      />
      <button type="submit" className="button button--primary quick-add__button" aria-label={submitLabel} disabled={!title.trim()}>
        <Plus size={22} />
      </button>
    </form>
  )
}

export function ProgressBar({ percent, label }: { percent: number; label?: string }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
    >
      <div className="progress__fill" style={{ width: `${percent}%` }} />
    </div>
  )
}

export function ImportanceDot({ importance, color }: { importance: Importance; color?: string }) {
  return (
    <span
      className={`dot dot--${importance.toLowerCase()}`}
      style={color ? { background: color } : undefined}
      aria-label={IMPORTANCE_LABEL[importance]}
    />
  )
}

export function TaskMarks({ task }: { task: Task }) {
  return (
    <>
      {task.rolledOver && !task.completed && <span className="tag tag--warning">перенесена</span>}
      {task.notDone && <span className="tag tag--danger">не выполнена</span>}
      {task.completed && <span className="tag tag--success">выполнена</span>}
    </>
  )
}

export interface TaskRowActions {
  onComplete?: () => void
  onMarkNotDone?: () => void
  onReopen?: () => void
  onDelete?: () => void
}

export function TaskRow({
  task,
  progress,
  today,
  onClick,
  actions,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onLongPressSelect,
}: {
  task: Task
  progress: number
  today: LocalDate
  onClick: () => void
  actions?: TaskRowActions
  selectionMode?: boolean
  selected?: boolean
  onToggleSelect?: () => void
  onLongPressSelect?: () => void
}) {
  const open = !task.completed && !task.notDone
  const title = task.title || 'Без названия'
  const hasActions = Boolean(
    !selectionMode &&
      actions &&
      (actions.onDelete || (open && (actions.onComplete || actions.onMarkNotDone)) || (task.completed && actions.onReopen)),
  )
  const pressTimer = useRef<number | undefined>(undefined)
  const pressStart = useRef<{ x: number; y: number } | null>(null)
  const longPressed = useRef(false)

  useEffect(() => () => window.clearTimeout(pressTimer.current), [])

  const clearPress = () => {
    window.clearTimeout(pressTimer.current)
    pressTimer.current = undefined
    pressStart.current = null
  }

  return (
    <div
      className={[
        'task-row',
        `importance-${task.importance.toLowerCase()}`,
        selectionMode ? 'is-selecting' : '',
        selected ? 'is-selected' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ '--task-color': taskAccentColor(task) } as CSSProperties}
    >
      <button
        className="task-row__open"
        aria-pressed={selectionMode ? selected : undefined}
        onPointerDown={(event) => {
          longPressed.current = false
          if (selectionMode || !onLongPressSelect || event.button !== 0) return
          pressStart.current = { x: event.clientX, y: event.clientY }
          pressTimer.current = window.setTimeout(() => {
            pressTimer.current = undefined
            longPressed.current = true
            navigator.vibrate?.(15)
            onLongPressSelect()
          }, 450)
        }}
        onPointerMove={(event) => {
          const start = pressStart.current
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) clearPress()
        }}
        onPointerUp={clearPress}
        onPointerCancel={clearPress}
        onContextMenu={(event) => {
          if (onLongPressSelect) event.preventDefault()
        }}
        onClick={() => {
          if (longPressed.current) {
            longPressed.current = false
            return
          }
          if (selectionMode) onToggleSelect?.()
          else onClick()
        }}
      >
        {selectionMode && (
          <span className={selected ? 'task-row__select is-selected' : 'task-row__select'} aria-hidden="true">
            {selected && <Check size={15} />}
          </span>
        )}
        <div className="task-row__body">
          <div className={task.completed || task.notDone ? 'task-row__title is-done' : 'task-row__title'}>
            {title}
          </div>
          <div className="task-row__meta">
            <div className="task-row__chips">
              <span className="task-chip">{HORIZON_LABEL[task.horizon]}</span>
              <span className={`task-chip task-chip--${task.importance.toLowerCase()}`}>
                {IMPORTANCE_LABEL[task.importance]} {formatCoefficient(task.importance)}
              </span>
            </div>
            {(task.dueDate || task.rolledOver || task.notDone || task.completed) && (
              <div className="task-row__side">
                {task.dueDate && (
                  <span
                    className="task-row__deadline"
                    title={formatRemaining(task.dueDate, today)}
                  >
                    {formatDeadline(task.dueDate, today, task.completed)}
                  </span>
                )}
                <TaskMarks task={task} />
              </div>
            )}
          </div>
        </div>
      </button>
      <div className="task-row__bottom">
        <div className="task-row__progress">
          <ProgressBar percent={progress} />
          <span className="task-row__percent">{progress}%</span>
        </div>
        {hasActions && actions && (
          <div className="task-row__actions">
            {open && actions.onComplete && (
              <button
                type="button"
                className="task-row__action task-row__action--complete"
                aria-label={`Выполнить: ${title}`}
                title="Выполнено"
                onClick={actions.onComplete}
              >
                <Check size={17} />
              </button>
            )}
            {open && actions.onMarkNotDone && (
              <button
                type="button"
                className="task-row__action"
                aria-label={`Не выполнена: ${title}`}
                title="Не выполнена"
                onClick={actions.onMarkNotDone}
              >
                <Close size={17} />
              </button>
            )}
            {task.completed && actions.onReopen && (
              <button
                type="button"
                className="task-row__action task-row__action--reopen"
                aria-label={`Вернуть в работу: ${title}`}
                title="Вернуть в работу"
                onClick={actions.onReopen}
              >
                <Undo size={17} />
              </button>
            )}
            {actions.onDelete && (
              <button
                type="button"
                className="task-row__action task-row__action--delete"
                aria-label={`Удалить: ${title}`}
                title="Удалить"
                onClick={actions.onDelete}
              >
                <Trash size={17} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function StatCard({ title, value, accent }: { title: string; value: string; accent?: boolean }) {
  return (
    <div className={accent ? 'stat-card is-accent' : 'stat-card'}>
      <div className="stat-card__title">{title}</div>
      <div className="stat-card__value">{value}</div>
    </div>
  )
}

export interface EmptyAction {
  label: string
  onClick: () => void
  disabled?: boolean
  secondary?: boolean
}

export function EmptyState({
  title,
  text,
  actions,
}: {
  title: string
  text?: string
  actions?: readonly EmptyAction[]
}) {
  return (
    <div className="empty">
      <div className="empty__title">{title}</div>
      {text && <div className="empty__text">{text}</div>}
      {actions && actions.length > 0 && (
        <div className="empty__actions">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={action.secondary ? 'button' : 'button button--primary'}
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Bottom sheet on phones; the Android back gesture closes it. */
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
  full,
}: {
  open: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  full?: boolean
}) {
  const titleId = useId()
  useBackClose(open, onClose)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className={full ? 'sheet sheet--full' : 'sheet'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sheet__header">
          <h2 id={titleId} className="sheet__title">
            {title}
          </h2>
          <button className="icon-button" onClick={onClose} aria-label="Закрыть">
            <Close />
          </button>
        </div>
        <div className="sheet__body">{children}</div>
        {footer && <div className="sheet__footer">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string | null }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {error && <span className="field__error">{error}</span>}
    </label>
  )
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div className={message ? 'toast is-visible' : 'toast'} role="status" aria-live="polite">
      {message}
    </div>
  )
}
