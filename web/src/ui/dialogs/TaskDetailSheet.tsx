import { useMemo, useState } from 'react'
import {
  HORIZONS,
  IMPORTANCES,
  MINUTES_PER_DAY,
  PointsEngine,
  ProgressCalculator,
  TaskTree,
  TrackingEngine,
  formatMinuteOfDay,
  isActive,
  isScheduled,
  parseLocalDate,
  scheduleTask,
  type Horizon,
  type Importance,
  type LocalDate,
  type Task,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { Field, ProgressBar, QuickAdd, Segmented, Sheet, TaskMarks } from '../components'
import { HORIZON_LABEL, IMPORTANCE_LABEL, formatMinutes, fullDate, parseTime } from '../format'
import { Check, ChevronRight, Copy, Edit, Play, Stop, Subtask, Trash, Undo } from '../icons'
import { timeZone } from '../PlannerContext'
import { ConfirmDialog } from './ConfirmDialog'

const QUICK_DURATIONS = [15, 30, 45, 60, 90, 120]

export function TaskDetailSheet({
  task,
  data,
  now,
  defaultDate,
  suggestedStart,
  onClose,
  onStartTracking,
  onStopTracking,
  onComplete,
  onMarkNotDone,
  onReopen,
  onAddSubtask,
  onToggleSubtask,
  onSave,
  onSaveTemplate,
  onDelete,
}: {
  task: Task
  data: PlannerData
  now: number
  defaultDate: LocalDate
  suggestedStart: number
  onClose: () => void
  onStartTracking: () => void
  onStopTracking: (sessionId: string) => void
  onComplete: () => void
  onMarkNotDone: () => void
  onReopen: () => void
  onAddSubtask: (title: string) => void
  onToggleSubtask: (taskId: string, completed: boolean) => void
  onSave: (task: Task) => void
  onSaveTemplate: () => void
  onDelete: () => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [addingSubtask, setAddingSubtask] = useState(false)
  const scheduledOnGrid = isScheduled(task)
  // A task already placed on the day grid opens as a compact action card:
  // its date/time fields stay hidden until "Изменить" is pressed.
  const [editing, setEditing] = useState(!scheduledOnGrid)
  const [title, setTitle] = useState(task.title)
  const [importance, setImportance] = useState<Importance>(task.importance)
  const [horizon, setHorizon] = useState<Horizon>(task.horizon)
  const [dueDate, setDueDate] = useState(task.dueDate ?? defaultDate)
  const [scheduled, setScheduled] = useState(isScheduled(task))
  const [scheduledDate, setScheduledDate] = useState(task.scheduledDate ?? defaultDate)
  const [start, setStart] = useState(formatMinuteOfDay(task.startMinute ?? suggestedStart))
  const [duration, setDuration] = useState(String(task.durationMinutes > 0 ? task.durationMinutes : 30))
  const [error, setError] = useState<string | null>(null)
  const tree = useMemo(() => new TaskTree(data.tasks), [data.tasks])
  const progress = useMemo(
    () =>
      new ProgressCalculator(data.tasks, data.settings.progressMode, (id) =>
        PointsEngine.actualMinutes(data.entries, id),
      ),
    [data.tasks, data.entries, data.settings.progressMode],
  )
  const children = tree.childrenOf(task.id)
  const isParent = children.length > 0
  const session = data.sessions.find((s) => s.taskId === task.id && isActive(s))
  const activeElapsed = session ? TrackingEngine.elapsedMinutes(session, now) : 0
  const percent = progress.percent(task.id)
  const actual = PointsEngine.actualMinutes(data.entries, task.id) + activeElapsed
  const open = !task.completed && !task.notDone
  const hasMarks = task.rolledOver || task.notDone || task.completed

  const save = () => {
    if (!title.trim()) return setError('Введите название')
    const due = parseLocalDate(dueDate)
    if (due === null) return setError('Укажите срок')

    const trimmed = title.trim()
    let updated: Task = { ...task, title: trimmed, importance, horizon, dueDate: due }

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

    setTitle(trimmed)
    setError(null)
    onSave(updated)
  }

  return (
    <Sheet open title={task.title || 'Без названия'} onClose={onClose}>
      {hasMarks && (
        <div className="detail__badges">
          <TaskMarks task={task} />
        </div>
      )}

      {task.completed && (
        <button type="button" className="button button--wide detail__reopen" onClick={onReopen}>
          <Undo size={18} /> Вернуть в работу
        </button>
      )}

      {editing ? (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Field label="Название">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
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
                    {formatMinutes(m)}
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

          <div className="button-row">
            {scheduledOnGrid && (
              <button type="button" className="button" onClick={() => setEditing(false)}>
                Отмена
              </button>
            )}
            <button type="submit" className="button button--primary">
              Сохранить
            </button>
          </div>
        </form>
      ) : (
        <div className="detail__compact-actions">
          {open && (
            <>
              <button type="button" className="button button--success" onClick={onComplete}>
                <Check size={18} /> Выполнено
              </button>
              <button type="button" className="button" onClick={onMarkNotDone}>
                Не выполнена
              </button>
            </>
          )}
          <button type="button" className="button button--primary" onClick={() => setEditing(true)}>
            <Edit size={18} /> Изменить
          </button>
        </div>
      )}

      <div className="detail__actions">
        <button type="button" className="text-button" onClick={() => setAddingSubtask((open) => !open)}>
          <Subtask size={18} /> Подзадача
        </button>
        <button type="button" className="text-button" onClick={onSaveTemplate}>
          <Copy size={18} /> В шаблон
        </button>
        <button type="button" className="text-button text-button--danger" onClick={() => setConfirmDelete(true)}>
          <Trash size={18} /> Удалить
        </button>
      </div>

      {addingSubtask && (
        <QuickAdd
          label="Новая подзадача"
          placeholder="Название подзадачи"
          submitLabel="Добавить подзадачу"
          onAdd={onAddSubtask}
        />
      )}

      {isParent && (
        <section className="subtasks">
          <div className="section-title">Подзадачи</div>
          <SubtaskList
            parentId={task.id}
            depth={0}
            tree={tree}
            percentOf={(id) => progress.percent(id)}
            onToggleSubtask={onToggleSubtask}
          />
        </section>
      )}

      {session ? (
        <div className="tracking">
          <div className="tracking__time" data-testid="tracking-elapsed">
            <span className="pulse" aria-hidden="true" />
            Идёт трекинг: {formatMinutes(activeElapsed)}
            {(() => {
              const overtime = TrackingEngine.overtimeMinutes(session, task, now, timeZone)
              return overtime > 0 ? <span className="tracking__overtime"> · переработка {formatMinutes(overtime)}</span> : null
            })()}
          </div>
          <button className="button button--primary button--wide" onClick={() => onStopTracking(session.id)}>
            <Stop size={18} /> Остановить трекинг
          </button>
        </div>
      ) : (
        open && (
          <button className="button button--primary button--wide" onClick={onStartTracking}>
            <Play size={18} /> Начать трекинг
          </button>
        )
      )}

      <details className="detail__more">
        <summary>
          <span>Подробнее</span>
          <ChevronRight size={18} />
        </summary>
        <div className="detail__more-body">
          <dl className="detail__facts">
            <div>
              <dt>Срок</dt>
              <dd>{task.dueDate ? fullDate(task.dueDate) : '—'}</dd>
            </div>
            <div>
              <dt>В плане</dt>
              <dd>
                {task.startMinute === null || task.scheduledDate === null
                  ? '—'
                  : `${formatMinuteOfDay(task.startMinute)}–${formatMinuteOfDay(task.startMinute + task.durationMinutes)}`}
              </dd>
            </div>
            <div>
              <dt>План</dt>
              <dd data-testid="planned">{formatMinutes(task.durationMinutes)}</dd>
            </div>
            <div>
              <dt>Факт</dt>
              <dd data-testid="actual">{formatMinutes(actual)}</dd>
            </div>
          </dl>

          <div className="detail__progress">
            <ProgressBar percent={percent} label="Выполнение" />
            <span>{percent}%</span>
          </div>
        </div>
      </details>

      <ConfirmDialog
        open={confirmDelete}
        title="Удалить задачу?"
        text="Задача и все её подзадачи будут удалены вместе с отработанным временем."
        confirmText="Удалить"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          onDelete()
        }}
      />
    </Sheet>
  )
}

function SubtaskList({
  parentId,
  depth,
  tree,
  percentOf,
  onToggleSubtask,
}: {
  parentId: string
  depth: number
  tree: TaskTree
  percentOf: (taskId: string) => number
  onToggleSubtask: (taskId: string, completed: boolean) => void
}) {
  return (
    <>
      {tree.childrenOf(parentId).map((child) => (
        <div key={child.id}>
          <div className="subtask" style={{ paddingLeft: 8 + depth * 18 }}>
            <button
              type="button"
              className={child.completed ? 'subtask__check is-done' : 'subtask__check'}
              aria-label={
                child.completed
                  ? `Снять отметку: ${child.title || 'Без названия'}`
                  : `Выполнить: ${child.title || 'Без названия'}`
              }
              aria-pressed={child.completed}
              onClick={() => onToggleSubtask(child.id, !child.completed)}
            >
              {child.completed && <Check size={14} />}
            </button>
            <span className={child.completed || child.notDone ? 'subtask__title is-done' : 'subtask__title'}>
              {child.title || 'Без названия'}
            </span>
            <span className="subtask__percent">{child.notDone ? 'не выполнена' : `${percentOf(child.id)}%`}</span>
          </div>
          <SubtaskList
            parentId={child.id}
            depth={depth + 1}
            tree={tree}
            percentOf={percentOf}
            onToggleSubtask={onToggleSubtask}
          />
        </div>
      ))}
    </>
  )
}
