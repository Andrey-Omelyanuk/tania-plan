import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import {
  DAY_MOODS,
  DAY_MOOD_EMOJI,
  DAY_MOOD_LABEL,
  DayTiles,
  HORIZONS,
  PeriodCalendar,
  Periods,
  PointsEngine,
  ProgressCalculator,
  dateParts,
  formatMinuteOfDay,
  horizonToPeriodType,
  isActive,
  plusDays,
  type DayMood,
  type DayTile,
  type Horizon,
  type LocalDate,
  type Task,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, EmptyState, QuickAdd, Segmented, TaskRow, type EmptyAction } from '../components'
import { Check, Close, Play } from '../icons'
import { MoveTasksDialog, SelectionBar, useTaskSelection } from '../selection'
import {
  HORIZON_LABEL,
  IMPORTANCE_LABEL,
  dayMonth,
  formatCoefficient,
  monthName,
  periodLabel,
  pluralTasks,
  shiftDate,
  weekday,
  weekdayShort,
  taskAccentColor,
} from '../format'

const GENERAL_TITLE: Record<Horizon, string | null> = {
  DAY: null,
  WEEK: 'Задачи недели',
  MONTH: 'Задачи месяца',
  YEAR: 'Задачи года',
}
const WEEKDAY_HEADERS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function PeriodsScreen({
  date,
  today,
  data,
  horizon,
  onHorizonChange,
  onAddTask,
  onOpenDay,
  onDateChange,
  onTaskClick,
  onCompleteTask,
  onMarkNotDone,
  onDeleteTask,
  onCompleteTasks,
  onMoveTasks,
  onMergeTasks,
  onSetDayMood,
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  horizon: Horizon
  onHorizonChange: (horizon: Horizon) => void
  onAddTask: (title: string, targetDate?: LocalDate) => void
  onOpenDay?: (date: LocalDate) => void
  onDateChange: (date: LocalDate) => void
  onTaskClick: (taskId: string) => void
  onCompleteTask: (taskId: string) => void
  onMarkNotDone: (taskId: string) => void
  onDeleteTask: (taskId: string) => void
  onCompleteTasks: (taskIds: string[]) => void
  onMoveTasks: (taskIds: string[], date: LocalDate) => void
  onMergeTasks: (taskIds: string[]) => void
  onSetDayMood: (date: LocalDate, mood: DayMood | null) => void
}) {
  const period = horizonToPeriodType(horizon)
  const [moving, setMoving] = useState(false)
  const moods = useMemo(() => new Map(data.dayMoods.map((entry) => [entry.date, entry.mood])), [data.dayMoods])
  const moodOf = (day: LocalDate): DayMood | null => moods.get(day) ?? null
  // Paging and switching the horizon drop the selection. The date is shared with other screens and
  // can change from there too, so a selection also counts only inside the period it was picked in.
  const periodKey = `${horizon}:${Periods.range(period, date).start}`
  const [selection, setSelection] = useState<{ periodKey: string; cell: LocalDate } | null>(null)
  const selected = selection?.periodKey === periodKey ? selection.cell : null
  const toggle = (cell: LocalDate) => setSelection(selected === cell ? null : { periodKey, cell })
  const goTo = (next: LocalDate) => {
    setSelection(null)
    onDateChange(next)
  }

  const allTaskIds = useMemo(() => new Set(data.tasks.map((task) => task.id)), [data.tasks])
  const general = useMemo(
    () =>
      topLevelTasks(Periods.tasksForHorizon(data.tasks, horizon, date), allTaskIds),
    [allTaskIds, data.tasks, horizon, date],
  )
  const progress = useMemo(
    () =>
      new ProgressCalculator(data.tasks, data.settings.progressMode, (id) =>
        PointsEngine.actualMinutes(data.entries, id),
      ),
    [data.tasks, data.entries, data.settings.progressMode],
  )

  const listOfCell = (cell: LocalDate): Task[] =>
    topLevelTasks(
      horizon === 'YEAR'
        ? PeriodCalendar.monthTasks(data.tasks, cell)
        : PeriodCalendar.dayTasks(data.tasks, cell),
      allTaskIds,
    )
  const countOf = (cell: LocalDate) => listOfCell(cell).length
  const tasks = horizon === 'WEEK' || selected === null ? general : listOfCell(selected)
  const taskSelection = useTaskSelection(`${periodKey}:${selected ?? ''}`)
  const title =
    horizon === 'WEEK'
      ? GENERAL_TITLE.WEEK
      : selected === null
        ? GENERAL_TITLE[horizon]
        : periodLabel(selected, horizon === 'YEAR' ? 'MONTH' : 'DAY', today)

  const previousWeekRange = Periods.range('WEEK', plusDays(date, -7))
  const currentWeekEnd = Periods.range('WEEK', date).endInclusive
  const previousWeekTails = useMemo(
    () =>
      data.tasks.filter(
        (task) =>
          !task.completed &&
          !task.notDone &&
          task.horizon === 'WEEK' &&
          task.dueDate !== null &&
          task.dueDate >= previousWeekRange.start &&
          task.dueDate <= previousWeekRange.endInclusive,
      ),
    [data.tasks, previousWeekRange.start, previousWeekRange.endInclusive],
  )

  const focusQuickAdd = () => {
    const input = document.getElementById('period-quick-add') as HTMLInputElement | null
    input?.scrollIntoView({ block: 'center' })
    input?.focus()
  }

  const horizonIn: Record<Horizon, string> = {
    DAY: 'день',
    WEEK: 'неделю',
    MONTH: 'месяц',
    YEAR: 'год',
  }

  const emptyActions = (emptyHorizon: Horizon, emptySelected: LocalDate | null): EmptyAction[] => {
    const actions: EmptyAction[] = [
      {
        label: `Добавить задачу на ${horizonIn[emptyHorizon]}`,
        onClick: focusQuickAdd,
      },
    ]
    if (emptyHorizon === 'WEEK' && emptySelected === null) {
      actions.push({
        label: 'Перенести хвосты с прошлой недели',
        onClick: () => {
          if (previousWeekTails.length === 0) return
          setSelection(null)
          onMoveTasks(
            previousWeekTails.map((task) => task.id),
            currentWeekEnd,
          )
        },
        disabled: previousWeekTails.length === 0,
        secondary: true,
      })
    }
    return actions
  }

  const addPlaceholder = `Новая задача на ${horizonIn[horizon]}`
  const cellProps = { today, selected, onToggle: toggle, countOf, moodOf }

  return (
    <div className={taskSelection.active ? 'screen screen--selecting' : 'screen'}>
      <header className="screen__header">
        <Segmented
          label="Горизонт"
          options={HORIZONS.map((h) => [h, HORIZON_LABEL[h]] as const)}
          value={horizon}
          onChange={(next) => {
            setSelection(null)
            onHorizonChange(next)
          }}
        />
        <DateNav
          label={periodLabel(date, period, today)}
          onPrevious={() => goTo(shiftDate(date, period, -1))}
          onNext={() => goTo(shiftDate(date, period, 1))}
        />
      </header>

      <QuickAdd
        label="Новая задача"
        placeholder={addPlaceholder}
        submitLabel="Добавить задачу"
        inputId="period-quick-add"
        onAdd={(title) => {
          setSelection(null)
          onAddTask(title)
        }}
      />

      {horizon === 'WEEK' && (
        <WeekBoard
          days={PeriodCalendar.weekDays(date)}
          tasksOf={listOfCell}
          today={today}
          moodOf={moodOf}
          percentOf={(id) => progress.percent(id)}
          onTaskClick={onTaskClick}
          onAddTask={onAddTask}
          onDeleteTask={onDeleteTask}
          onOpenDay={onOpenDay}
        />
      )}

      {horizon === 'MONTH' && (
        <div className="calendar calendar--month" role="group" aria-label="Календарь месяца">
          {WEEKDAY_HEADERS.map((name) => (
            <div key={name} className="calendar__head" data-testid="calendar-head">
              {name}
            </div>
          ))}
          {PeriodCalendar.monthGrid(date)
            .flat()
            .map((day, index) =>
              day === null ? (
                <div key={`blank-${index}`} className="calendar__blank" data-testid="calendar-blank" aria-hidden="true" />
              ) : (
                <DayCell key={day} day={day} {...cellProps} />
              ),
            )}
        </div>
      )}

      {horizon === 'YEAR' && (
        <div className="calendar calendar--year" role="group" aria-label="Календарь года">
          {PeriodCalendar.yearMonths(date).map((month) => {
            const count = countOf(month)
            const current = dateParts(month).year === dateParts(today).year && dateParts(month).month === dateParts(today).month
            return (
              <button
                key={month}
                type="button"
                className={['calendar__cell', 'calendar__month', current ? 'is-today' : '', selected === month ? 'is-selected' : ''].join(' ')}
                aria-current={current ? 'date' : undefined}
                aria-pressed={selected === month}
                aria-label={`${monthName(month)}, ${pluralTasks(count)}`}
                onClick={() => toggle(month)}
              >
                <span className="calendar__month-name">{monthName(month)}</span>
                <span className="calendar__count">{count > 0 ? count : ''}</span>
              </button>
            )
          })}
        </div>
      )}

      {horizon === 'MONTH' && selected !== null && (
        <div className="mood-picker" role="group" aria-label="Настроение дня">
          <span className="mood-picker__label">Настроение дня</span>
          {DAY_MOODS.map((moodOption) => {
            const activeMood = moodOf(selected) === moodOption
            return (
              <button
                type="button"
                key={moodOption}
                className={activeMood ? 'mood-button is-active' : 'mood-button'}
                aria-label={DAY_MOOD_LABEL[moodOption]}
                title={DAY_MOOD_LABEL[moodOption]}
                aria-pressed={activeMood}
                onClick={() => onSetDayMood(selected, activeMood ? null : moodOption)}
              >
                {DAY_MOOD_EMOJI[moodOption]}
              </button>
            )
          })}
        </div>
      )}

      {horizon === 'DAY' ? (
        <DayTilesGrid
          tiles={DayTiles.build({
            tasks: data.tasks,
            date,
            trackedTaskIds: new Set(data.sessions.filter(isActive).map((s) => s.taskId)),
          })}
          percentOf={(id) => progress.percent(id)}
          onTaskClick={onTaskClick}
          onAddTask={focusQuickAdd}
        />
      ) : (
        <section className="list" aria-label={title ?? undefined}>
          {title && <h2 className="section-title">{title}</h2>}
          {tasks.length === 0 ? (
            <EmptyState
              {...emptyText(horizon, selected)}
              actions={emptyActions(horizon, selected)}
            />
          ) : (
            tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                progress={progress.percent(task.id)}
                today={today}
                onClick={() => onTaskClick(task.id)}
                actions={{
                  onComplete: () => onCompleteTask(task.id),
                  onMarkNotDone: () => onMarkNotDone(task.id),
                  onDelete: () => onDeleteTask(task.id),
                }}
                selectionMode={taskSelection.active}
                selected={taskSelection.selectedIds.has(task.id)}
                onToggleSelect={() => taskSelection.toggle(task.id)}
                onLongPressSelect={() => taskSelection.start(task.id)}
              />
            ))
          )}
        </section>
      )}

      {taskSelection.active && (
        <SelectionBar
          count={taskSelection.selectedIds.size}
          onComplete={() => {
            onCompleteTasks([...taskSelection.selectedIds])
            taskSelection.clear()
          }}
          onMove={() => setMoving(true)}
          onMerge={() => {
            onMergeTasks([...taskSelection.selectedIds])
            taskSelection.clear()
          }}
          onCancel={taskSelection.clear}
        />
      )}

      {moving && (
        <MoveTasksDialog
          count={taskSelection.selectedIds.size}
          today={today}
          onClose={() => setMoving(false)}
          onMove={(target) => {
            onMoveTasks([...taskSelection.selectedIds], target)
            setMoving(false)
            taskSelection.clear()
          }}
        />
      )}
    </div>
  )
}

function WeekBoard({
  days,
  tasksOf,
  today,
  moodOf,
  percentOf,
  onTaskClick,
  onAddTask,
  onDeleteTask,
  onOpenDay,
}: {
  days: LocalDate[]
  tasksOf: (day: LocalDate) => Task[]
  today: LocalDate
  moodOf: (day: LocalDate) => DayMood | null
  percentOf: (taskId: string) => number
  onTaskClick: (taskId: string) => void
  onAddTask: (title: string, targetDate?: LocalDate) => void
  onDeleteTask: (taskId: string) => void
  onOpenDay?: (date: LocalDate) => void
}) {
  const [addingDay, setAddingDay] = useState<LocalDate | null>(null)
  const [draft, setDraft] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const title = draft.trim()
    if (!title || addingDay === null) return
    onAddTask(title, addingDay)
    setDraft('')
    setAddingDay(null)
  }

  return (
    <section className="week-board" role="group" aria-label="Календарь недели">
      {days.map((day, index) => {
        const tasks = tasksOf(day)
        const mood = moodOf(day)
        const count = tasks.length
        return (
          <div
            key={day}
            className={[
              'week-day',
              index === 6 ? 'week-day--wide' : '',
              day === today ? 'is-today' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            data-date={day}
          >
            <div className="week-day__head">
              <button
                type="button"
                className={day === today ? 'week-day__date is-today' : 'week-day__date'}
                aria-current={day === today ? 'date' : undefined}
                aria-label={`${dayMonth(day)}, ${weekday(day)}, ${pluralTasks(count)}${mood ? `, ${DAY_MOOD_LABEL[mood]}` : ''}`}
                title="Открыть день"
                onClick={() => onOpenDay?.(day)}
              >
                <span className="week-day__weekday">{weekdayShort(day)}</span>
                <span className="week-day__number">{dateParts(day).day}</span>
                {mood && (
                  <span className="week-day__mood" data-testid="calendar-mood" aria-hidden="true">
                    {DAY_MOOD_EMOJI[mood]}
                  </span>
                )}
                <span
                  className="calendar__count calendar__count--label"
                  title={count > 0 ? pluralTasks(count) : undefined}
                >
                  {count > 0 ? pluralTasks(count) : ''}
                </span>
              </button>
              <button
                type="button"
                className="week-day__add"
                aria-label={`Добавить задачу на ${dayMonth(day)}`}
                onClick={() => {
                  setAddingDay(addingDay === day ? null : day)
                  setDraft('')
                }}
              >
                +
              </button>
            </div>

            {addingDay === day && (
              <form className="week-day__form" onSubmit={submit}>
                <input
                  className="input input--small"
                  autoFocus
                  aria-label={`Новая задача на ${dayMonth(day)}`}
                  placeholder="Задача"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <button type="submit" className="button button--small button--primary">
                  ОК
                </button>
              </form>
            )}

            {tasks.length > 0 && (
              <div className="week-day__tasks">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`week-day__task ${task.completed ? 'is-completed' : ''} ${task.notDone ? 'is-not-done' : ''}`}
                  >
                    <button
                      type="button"
                      className="week-day__task-open"
                      onClick={() => onTaskClick(task.id)}
                      title={`${task.title} · ${percentOf(task.id)}%`}
                    >
                      <span className={task.completed || task.notDone ? 'is-done' : ''}>
                        {task.title || 'Без названия'}
                      </span>
                      {task.startMinute !== null && (
                        <span className="week-day__task-time">{formatMinuteOfDay(task.startMinute)}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="week-day__task-remove"
                      aria-label={`Удалить: ${task.title || 'Без названия'}`}
                      onClick={() => onDeleteTask(task.id)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}

function topLevelTasks(tasks: Task[], allTaskIds: ReadonlySet<string>): Task[] {
  return tasks.filter((task) => task.parentId === null || !allTaskIds.has(task.parentId))
}

const RING_RADIUS = 22
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

function DayTilesGrid({
  tiles,
  percentOf,
  onTaskClick,
  onAddTask,
}: {
  tiles: DayTile[]
  percentOf: (taskId: string) => number
  onTaskClick: (taskId: string) => void
  onAddTask: () => void
}) {
  if (tiles.length === 0) {
    return (
      <EmptyState
        title="Задач на этот период нет"
        text="Добавьте задачу с горизонтом «День»."
        actions={[{ label: 'Добавить задачу на день', onClick: onAddTask }]}
      />
    )
  }
  return (
    <section className="tiles" aria-label="Задачи дня">
      {tiles.map(({ task, icon, letter, startMinute }) => {
        const percent = percentOf(task.id)
        const time = startMinute === null ? null : formatMinuteOfDay(startMinute)
        const state = task.notDone ? 'is-not-done' : task.completed ? 'is-completed' : ''
        return (
          <button
            key={task.id}
            type="button"
            className={`tile ${state}`}
            aria-label={time ? `${task.title}, ${time}` : task.title}
            title={`${task.title} · ${IMPORTANCE_LABEL[task.importance]} ${formatCoefficient(task.importance)}${time ? ` · ${time}` : ''}`}
            onClick={() => onTaskClick(task.id)}
          >
            {task.rolledOver && !task.completed && (
              <span className="tile__rolled" data-testid="tile-rolled" title="перенесена">
                ↻
              </span>
            )}
            <span className="tile__badge">
              <svg className="tile__ring" viewBox="0 0 48 48" data-percent={percent} aria-hidden="true">
                <circle className="tile__ring-track" cx="24" cy="24" r={RING_RADIUS} />
                <circle
                  className="tile__ring-fill"
                  cx="24"
                  cy="24"
                  r={RING_RADIUS}
                  strokeDasharray={RING_LENGTH}
                  strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
                  transform="rotate(-90 24 24)"
                />
              </svg>
              <span
                className={`tile__icon importance-${task.importance.toLowerCase()}`}
                style={{ '--task-color': taskAccentColor(task) } as CSSProperties}
                data-icon={icon.toLowerCase()}
              >
                {icon === 'CHECK' && <Check size={20} />}
                {icon === 'CROSS' && <Close size={20} />}
                {icon === 'PLAY' && <Play size={16} />}
                {icon === 'LETTER' && letter}
              </span>
            </span>
            <span className="tile__title">{task.title}</span>
            {time && <span className="tile__time">{time}</span>}
          </button>
        )
      })}
    </section>
  )
}

function DayCell({
  day,
  today,
  selected,
  withWeekday = false,
  onToggle,
  countOf,
  moodOf,
}: {
  day: LocalDate
  today: LocalDate
  selected: LocalDate | null
  withWeekday?: boolean
  onToggle: (day: LocalDate) => void
  countOf: (day: LocalDate) => number
  moodOf: (day: LocalDate) => DayMood | null
}) {
  const count = countOf(day)
  const mood = moodOf(day)
  return (
    <button
      type="button"
      className={['calendar__cell', 'calendar__day', day === today ? 'is-today' : '', selected === day ? 'is-selected' : ''].join(' ')}
      aria-current={day === today ? 'date' : undefined}
      aria-pressed={selected === day}
      aria-label={`${dayMonth(day)}, ${weekday(day)}, ${pluralTasks(count)}${mood ? `, ${DAY_MOOD_LABEL[mood]}` : ''}`}
      onClick={() => onToggle(day)}
    >
      {mood && (
        <span className="calendar__mood" data-testid="calendar-mood" aria-hidden="true">
          {DAY_MOOD_EMOJI[mood]}
        </span>
      )}
      {withWeekday && <span className="calendar__weekday">{weekdayShort(day)}</span>}
      <span className="calendar__number">{dateParts(day).day}</span>
      <span
        className={withWeekday ? 'calendar__count calendar__count--label' : 'calendar__count'}
        title={count > 0 ? pluralTasks(count) : undefined}
      >
        {count > 0 ? (withWeekday ? pluralTasks(count) : count) : ''}
      </span>
    </button>
  )
}

function emptyText(horizon: Horizon, selected: LocalDate | null): { title: string; text?: string } {
  if (selected === null) {
    return { title: 'Задач на этот период нет', text: `Добавьте задачу с горизонтом «${HORIZON_LABEL[horizon]}».` }
  }
  return horizon === 'YEAR'
    ? { title: 'Задач на этот месяц нет', text: 'Добавьте задачу с горизонтом «Месяц».' }
    : { title: 'На этот день задач нет' }
}
