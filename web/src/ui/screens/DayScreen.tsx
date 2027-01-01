import { useEffect, useMemo, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from 'react'
import {
  DayScheduleSettings,
  DayTimeline,
  HORIZONS,
  Periods,
  PointsEngine,
  ProgressCalculator,
  dateOf,
  formatMinuteOfDay,
  isActive,
  isScheduled,
  plusDays,
  type DayView,
  type Horizon,
  type LocalDate,
  type Task,
  type TrackingSession,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, Segmented, TaskRow } from '../components'
import { ClockView } from '../day/ClockView'
import { Timeline, type TimelineActions } from '../day/Timeline'
import { HORIZON_LABEL, periodLabel, relativeDayName } from '../format'
import { Check, Clock, Plus, ViewHorizontal, ViewVertical } from '../icons'
import { timeZone } from '../PlannerContext'
import { MoveTasksDialog, SelectionBar, useTaskSelection } from '../selection'

const DAY_VIEW_OPTIONS: ReadonlyArray<{ view: DayView; label: string; Icon: ComponentType<{ size?: number }> }> = [
  { view: 'VERTICAL', label: 'Вертикальная лента', Icon: ViewVertical },
  { view: 'HORIZONTAL', label: 'Горизонтальная лента', Icon: ViewHorizontal },
  { view: 'CLOCK', label: 'Круглые часы', Icon: Clock },
]

export function DayScreen({
  date,
  data,
  now,
  onDateChange,
  onDayViewChange,
  onAddTask,
  onTaskClick,
  onCompleteTask,
  onMarkNotDone,
  onReopenTask,
  onDeleteTask,
  onCompleteTasks,
  onMoveTasks,
  onMergeTasks,
  onStartTracking,
  onStopTracking,
  onMoveTask,
  periodHorizon,
  onPeriodHorizonChange,
  periodsOpen,
  onPeriodsOpenChange,
  periodsContent,
}: {
  date: LocalDate
  data: PlannerData
  now: number
  onDateChange: (date: LocalDate) => void
  onDayViewChange: (view: DayView) => void
  onAddTask: (title: string) => void
  onTaskClick: (taskId: string) => void
  onCompleteTask: (taskId: string) => void
  onMarkNotDone: (taskId: string) => void
  onReopenTask: (taskId: string) => void
  onDeleteTask: (taskId: string) => void
  onCompleteTasks: (taskIds: string[]) => void
  onMoveTasks: (taskIds: string[], date: LocalDate) => void
  onMergeTasks: (taskIds: string[]) => void
  onStartTracking: (taskId: string) => void
  onStopTracking: (sessionId: string) => void
  onMoveTask: (taskId: string, startMinute: number) => void
  periodHorizon: Horizon
  onPeriodHorizonChange: (horizon: Horizon) => void
  periodsOpen: boolean
  onPeriodsOpenChange: (open: boolean) => void
  periodsContent: ReactNode
}) {
  const today = dateOf(now, timeZone)
  const [moving, setMoving] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const selection = useTaskSelection(`${date}:${periodsOpen ? 'periods' : 'day'}`)
  const view = data.settings.dayView
  const previousView = useRef(view)

  // The day view is a separate visual mode: switching to the clock should show the whole dial
  // from the top instead of keeping the timeline's scroll position near the current hour.
  useEffect(() => {
    if (previousView.current === view) return
    previousView.current = view
    document.querySelector('.screen')?.scrollTo({ top: 0 })
  }, [view])
  useEffect(() => {
    if (!periodsOpen) return
    setQuickAddOpen(false)
    rootRef.current?.scrollTo({ top: 0 })
  }, [periodsOpen])

  const wake = DayScheduleSettings.wakeMinute(date, data.settings, data.dayOverrides)
  const sleep = DayScheduleSettings.sleepMinute(date, data.settings, data.dayOverrides)
  const timeline = useMemo(
    () => DayTimeline.build({ date, wakeMinute: wake, sleepMinute: sleep, tasks: data.tasks }),
    [date, wake, sleep, data.tasks],
  )
  const progress = useMemo(
    () =>
      new ProgressCalculator(data.tasks, data.settings.progressMode, (id) =>
        PointsEngine.actualMinutes(data.entries, id),
      ),
    [data.tasks, data.entries, data.settings.progressMode],
  )
  const activeByTask = useMemo(() => {
    const map = new Map<string, TrackingSession>()
    data.sessions.filter(isActive).forEach((s) => map.set(s.taskId, s))
    return map
  }, [data.sessions])

  // Subtasks belong to their parent wherever it is shown; they never become standalone day tasks.
  const allTaskIds = useMemo(() => new Set(data.tasks.map((task) => task.id)), [data.tasks])
  const subtasksByParent = useMemo(() => {
    const map = new Map<string, Task[]>()
    for (const task of data.tasks) {
      if (task.parentId === null) continue
      const children = map.get(task.parentId) ?? []
      children.push(task)
      map.set(task.parentId, children)
    }
    return map
  }, [data.tasks])

  // Day tasks without a time slot would otherwise be invisible on the day screen.
  const unscheduled = useMemo(() => {
    const dayTasks = Periods.tasksForHorizon(data.tasks, 'DAY', date)
    return dayTasks.filter(
      (task) =>
        !isScheduled(task) &&
        (task.parentId === null || !allTaskIds.has(task.parentId)),
    )
  }, [allTaskIds, data.tasks, date])

  const actions: TimelineActions = {
    percentOf: (id) => progress.percent(id),
    actualMinutesOf: (id) => PointsEngine.actualMinutes(data.entries, id),
    activeByTask,
    onTaskClick,
    onStartTracking,
    onStopTracking,
    onMoveTask,
  }
  const isToday = date === today

  return (
    <div
      ref={rootRef}
      className={
        selection.active && !periodsOpen ? 'screen screen--day screen--selecting' : 'screen screen--day'
      }
    >
      <div className="day-top">
        <div className="day-strip">
          <Segmented
            label="Горизонт"
            options={HORIZONS.map((horizon) => [horizon, HORIZON_LABEL[horizon]] as const)}
            value={periodHorizon}
            onChange={(next) => {
              if (periodsOpen && next === periodHorizon) {
                onPeriodsOpenChange(false)
                return
              }
              if (next !== periodHorizon) onPeriodHorizonChange(next)
              if (!periodsOpen) onPeriodsOpenChange(true)
            }}
          />
        </div>
        {!periodsOpen && (
          <header className="day-header">
            <DateNav
              label={periodLabel(date, 'DAY', today)}
              hint={relativeDayName(date, today)}
              onPrevious={() => onDateChange(plusDays(date, -1))}
              onNext={() => onDateChange(plusDays(date, 1))}
              onLabelClick={isToday ? undefined : () => onDateChange(today)}
            />
            <div className="day-subheader">
              <div className="screen__subtitle">
                Бодрствование {formatMinuteOfDay(wake)}–{formatMinuteOfDay(sleep)}
              </div>
              <div className="day-tools">
                <div className="segmented segmented--icons" role="radiogroup" aria-label="Вид дня">
                  {DAY_VIEW_OPTIONS.map(({ view: option, label, Icon }) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={option === view}
                      aria-label={label}
                      title={label}
                      className={option === view ? 'segmented__item is-active' : 'segmented__item'}
                      onClick={() => onDayViewChange(option)}
                    >
                      <Icon size={18} />
                    </button>
                  ))}
                </div>
                <button
                  id="day-add-toggle"
                  type="button"
                  className="button button--primary day-add-toggle"
                  aria-label={quickAddOpen ? 'Скрыть ввод задачи' : 'Добавить задачу'}
                  aria-expanded={quickAddOpen}
                  onClick={() => setQuickAddOpen((open) => !open)}
                >
                  <Plus size={18} />
                </button>
              </div>
            </div>
            {quickAddOpen && <DayQuickAdd onAdd={onAddTask} />}
          </header>
        )}
      </div>

      {periodsOpen ? (
        <div className="day-periods">{periodsContent}</div>
      ) : (
        <>
      {view === 'CLOCK' ? (
        <ClockView
          timeline={timeline}
          isToday={isToday}
          now={now}
          actions={actions}
          subtasksByParent={subtasksByParent}
        />
      ) : (
        <Timeline
          orientation={view === 'HORIZONTAL' ? 'horizontal' : 'vertical'}
          timeline={timeline}
          isToday={isToday}
          now={now}
          actions={actions}
        />
      )}

      {unscheduled.length > 0 && (
        <section className="unscheduled" aria-label="Задачи дня без времени">
          <div className="section-title">Без времени</div>
          {unscheduled.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              progress={progress.percent(task.id)}
              today={today}
              onClick={() => onTaskClick(task.id)}
              actions={{
                onComplete: () => onCompleteTask(task.id),
                onMarkNotDone: () => onMarkNotDone(task.id),
                onReopen: task.completed ? () => onReopenTask(task.id) : undefined,
                onDelete: () => onDeleteTask(task.id),
              }}
              selectionMode={selection.active}
              selected={selection.selectedIds.has(task.id)}
              onToggleSelect={() => selection.toggle(task.id)}
              onLongPressSelect={() => selection.start(task.id)}
            />
          ))}
        </section>
      )}

      {selection.active && (
        <SelectionBar
          count={selection.selectedIds.size}
          onComplete={() => {
            onCompleteTasks([...selection.selectedIds])
            selection.clear()
          }}
          onMove={() => setMoving(true)}
          onMerge={() => {
            onMergeTasks([...selection.selectedIds])
            selection.clear()
          }}
          onCancel={selection.clear}
        />
      )}

      {moving && (
        <MoveTasksDialog
          count={selection.selectedIds.size}
          today={today}
          onClose={() => setMoving(false)}
          onMove={(target) => {
            onMoveTasks([...selection.selectedIds], target)
            setMoving(false)
            selection.clear()
          }}
        />
      )}
        </>
      )}
    </div>
  )
}

function DayQuickAdd({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    onAdd(trimmed)
    setTitle('')
    inputRef.current?.focus()
  }

  return (
    <form className="quick-add day-quick-add" onSubmit={submit}>
      <input
        ref={inputRef}
        id="day-quick-add"
        className="input quick-add__input"
        value={title}
        placeholder="Новая задача на сегодня"
        aria-label="Новая задача"
        enterKeyHint="done"
        onChange={(event) => setTitle(event.target.value)}
      />
      <button
        type="submit"
        className="button button--primary quick-add__button"
        aria-label="Добавить задачу"
        disabled={!title.trim()}
      >
        <Check size={17} />
      </button>
    </form>
  )
}
