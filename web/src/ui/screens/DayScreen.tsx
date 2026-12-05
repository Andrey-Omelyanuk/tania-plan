import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  DayScheduleSettings,
  DayTimeline,
  Periods,
  PointsEngine,
  ProgressCalculator,
  TrackingEngine,
  dateOf,
  formatMinuteOfDay,
  isActive,
  isScheduled,
  minuteOfDayAt,
  plusDays,
  type LocalDate,
  type TimelineTask,
  type TrackingSession,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, ProgressBar, TaskRow } from '../components'
import { periodLabel, relativeDayName } from '../format'
import { Play, Stop } from '../icons'
import { timeZone } from '../PlannerContext'

const PX_PER_MINUTE = 1.2
const MIN_CARD_HEIGHT = 30
const LONG_PRESS_MS = 350
const DRAG_SNAP_MINUTES = 5

export function DayScreen({
  date,
  data,
  now,
  onDateChange,
  onTaskClick,
  onStartTracking,
  onStopTracking,
  onMoveTask,
}: {
  date: LocalDate
  data: PlannerData
  now: number
  onDateChange: (date: LocalDate) => void
  onTaskClick: (taskId: string) => void
  onStartTracking: (taskId: string) => void
  onStopTracking: (sessionId: string) => void
  onMoveTask: (taskId: string, startMinute: number) => void
}) {
  const today = dateOf(now, timeZone)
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

  // Day tasks without a time slot would otherwise be invisible on the day screen.
  const unscheduled = useMemo(() => {
    const list = Periods.tasksForHorizon(data.tasks, 'DAY', date).filter((t) => !isScheduled(t))
    const ids = new Set(list.map((t) => t.id))
    return list.filter((t) => t.parentId === null || !ids.has(t.parentId))
  }, [data.tasks, date])

  return (
    <div className="screen screen--day">
      <header className="screen__header">
        <DateNav
          label={periodLabel(date, 'DAY', today)}
          hint={relativeDayName(date, today)}
          onPrevious={() => onDateChange(plusDays(date, -1))}
          onNext={() => onDateChange(plusDays(date, 1))}
          onLabelClick={date === today ? undefined : () => onDateChange(today)}
        />
        <div className="screen__subtitle">
          Бодрствование {formatMinuteOfDay(wake)}–{formatMinuteOfDay(sleep)}
        </div>
      </header>

      {unscheduled.length > 0 && (
        <section className="unscheduled" aria-label="Задачи дня без времени">
          <div className="section-title">Без времени</div>
          {unscheduled.map((task) => (
            <TaskRow key={task.id} task={task} progress={progress.percent(task.id)} onClick={() => onTaskClick(task.id)} />
          ))}
        </section>
      )}

      <Timeline
        timeline={timeline}
        isToday={date === today}
        now={now}
        percentOf={(id) => progress.percent(id)}
        activeByTask={activeByTask}
        onTaskClick={onTaskClick}
        onStartTracking={onStartTracking}
        onStopTracking={onStopTracking}
        onMoveTask={onMoveTask}
      />
    </div>
  )
}

function Timeline({
  timeline,
  isToday,
  now,
  percentOf,
  activeByTask,
  onTaskClick,
  onStartTracking,
  onStopTracking,
  onMoveTask,
}: {
  timeline: DayTimeline
  isToday: boolean
  now: number
  percentOf: (taskId: string) => number
  activeByTask: Map<string, TrackingSession>
  onTaskClick: (taskId: string) => void
  onStartTracking: (taskId: string) => void
  onStopTracking: (sessionId: string) => void
  onMoveTask: (taskId: string, startMinute: number) => void
}) {
  const { wakeMinute: wake, sleepMinute: sleep } = timeline
  const total = Math.max(sleep - wake, 60)
  const height = total * PX_PER_MINUTE
  const nowMinute = minuteOfDayAt(now, timeZone)
  const showNow = isToday && nowMinute >= wake && nowMinute <= sleep
  const gridRef = useRef<HTMLDivElement>(null)

  const hours: number[] = []
  for (let minute = Math.ceil(wake / 60) * 60; minute <= sleep; minute += 60) hours.push(minute)

  // Opening today's plan lands on the current hour instead of the morning.
  useLayoutEffect(() => {
    const grid = gridRef.current
    const screen = grid?.closest('.screen')
    if (!showNow || !grid || !screen) return
    // The grid sits below the sticky header and the "без времени" list, so measure where it starts.
    const gridTop = grid.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop
    const nowY = gridTop + (nowMinute - wake) * PX_PER_MINUTE
    // Only scroll when "now" would be below the first screen; otherwise the day's start stays visible.
    if (nowY > screen.clientHeight * 0.6) screen.scrollTo({ top: Math.max(nowY - screen.clientHeight * 0.35, 0) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline.date])

  return (
    <div className="timeline" style={{ height }} ref={gridRef} data-testid="timeline">
      <div className="timeline__labels">
        {hours.map((minute) => (
          <div key={minute} className="timeline__label" style={{ top: (minute - wake) * PX_PER_MINUTE }}>
            {formatMinuteOfDay(minute)}
          </div>
        ))}
      </div>
      <div className="timeline__grid">
        {hours.map((minute) => (
          <div key={minute} className="timeline__line" style={{ top: (minute - wake) * PX_PER_MINUTE }} />
        ))}
        {timeline.tasks.length === 0 && (
          <div className="timeline__empty">На этот день задач нет. Нажмите «+», чтобы добавить.</div>
        )}
        {timeline.tasks.map((item) => (
          <TimelineCard
            key={item.task.id}
            item={item}
            laneCount={timeline.laneCount}
            wake={wake}
            sleep={sleep}
            active={activeByTask.get(item.task.id) ?? null}
            now={now}
            percent={percentOf(item.task.id)}
            onClick={() => onTaskClick(item.task.id)}
            onStart={() => onStartTracking(item.task.id)}
            onStop={(sessionId) => onStopTracking(sessionId)}
            onMove={(start) => onMoveTask(item.task.id, start)}
          />
        ))}
        {showNow && (
          <div className="timeline__now" style={{ top: (nowMinute - wake) * PX_PER_MINUTE }} aria-hidden="true" />
        )}
      </div>
    </div>
  )
}

function TimelineCard({
  item,
  laneCount,
  wake,
  sleep,
  active,
  now,
  percent,
  onClick,
  onStart,
  onStop,
  onMove,
}: {
  item: TimelineTask
  laneCount: number
  wake: number
  sleep: number
  active: TrackingSession | null
  now: number
  percent: number
  onClick: () => void
  onStart: () => void
  onStop: (sessionId: string) => void
  onMove: (startMinute: number) => void
}) {
  const { task } = item
  const [dragMinutes, setDragMinutes] = useState<number | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{
    pointerId: number
    startY: number
    timer: number | undefined
    dragging: boolean
    moved: boolean
  } | null>(null)

  const latestStart = Math.max(sleep - item.durationMinutes, wake)
  const clampStart = (minute: number) => Math.min(Math.max(minute, wake), latestStart)

  // Chrome on Android scrolls the page on touchmove unless it is cancelled; it must be a
  // non-passive native listener, which React's synthetic onTouchMove cannot provide.
  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const onTouchMove = (event: TouchEvent) => {
      if (gesture.current?.dragging) event.preventDefault()
    }
    card.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => card.removeEventListener('touchmove', onTouchMove)
  }, [])

  const visibleStart = Math.min(Math.max(item.startMinute, wake), Math.max(sleep - 1, wake))
  const visibleEnd = Math.min(Math.max(item.startMinute + item.durationMinutes, wake + 1), sleep)
  const shownStart = dragMinutes === null ? visibleStart : clampStart(item.startMinute + dragMinutes)
  const top = (shownStart - wake) * PX_PER_MINUTE
  const height = Math.max((visibleEnd - visibleStart) * PX_PER_MINUTE, MIN_CARD_HEIGHT)
  const width = `calc(${100 / laneCount}% - 4px)`
  const left = `calc(${(100 / laneCount) * item.lane}%)`
  const compact = height < 52

  const state = task.notDone ? 'is-not-done' : task.completed ? 'is-completed' : active ? 'is-tracking' : ''
  const elapsed = active ? TrackingEngine.elapsedMinutes(active, now) : 0
  const overtime = active ? TrackingEngine.overtimeMinutes(active, task, now, timeZone) : 0

  return (
    <div
      ref={cardRef}
      className={`card importance-${task.importance.toLowerCase()} ${state} ${dragMinutes !== null ? 'is-dragging' : ''} ${compact ? 'is-compact' : ''}`}
      style={{ top, height, width, left }}
      role="button"
      tabIndex={0}
      aria-label={`${task.title}, ${formatMinuteOfDay(item.startMinute)}`}
      data-task-id={task.id}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onClick()
      }}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const timer = window.setTimeout(() => {
          const g = gesture.current
          if (!g || g.moved) return
          g.dragging = true
          setDragMinutes(0)
          cardRef.current?.setPointerCapture(g.pointerId)
          navigator.vibrate?.(15)
        }, LONG_PRESS_MS)
        gesture.current = { pointerId: event.pointerId, startY: event.clientY, timer, dragging: false, moved: false }
      }}
      onPointerMove={(event) => {
        const g = gesture.current
        if (!g || g.pointerId !== event.pointerId) return
        const dy = event.clientY - g.startY
        if (!g.dragging) {
          // Moving before the long press fires means the user is scrolling, not dragging.
          if (Math.abs(dy) > 8) {
            g.moved = true
            window.clearTimeout(g.timer)
          }
          return
        }
        const minutes = Math.round(dy / PX_PER_MINUTE / DRAG_SNAP_MINUTES) * DRAG_SNAP_MINUTES
        setDragMinutes(minutes)
      }}
      onPointerUp={(event) => {
        const g = gesture.current
        gesture.current = null
        if (!g || g.pointerId !== event.pointerId) return
        window.clearTimeout(g.timer)
        if (g.dragging) {
          const delta = dragMinutes ?? 0
          setDragMinutes(null)
          const newStart = clampStart(item.startMinute + delta)
          if (newStart !== item.startMinute) onMove(newStart)
        } else if (!g.moved) {
          onClick()
        }
      }}
      onPointerCancel={() => {
        if (gesture.current) window.clearTimeout(gesture.current.timer)
        gesture.current = null
        setDragMinutes(null)
      }}
    >
      <div className="card__content">
        <div className="card__title">{task.title}</div>
        <div className="card__time">
          {dragMinutes !== null
            ? `${formatMinuteOfDay(shownStart)}–${formatMinuteOfDay(shownStart + item.durationMinutes)}`
            : `${formatMinuteOfDay(item.startMinute)}–${formatMinuteOfDay(item.startMinute + item.durationMinutes)}`}
          {active && (
            <span className="card__elapsed">
              {' · '}
              {elapsed} мин{overtime > 0 ? ` (+${overtime})` : ''}
            </span>
          )}
        </div>
      </div>
      {!task.completed && !task.notDone && (
        <button
          className={active ? 'card__action is-stop' : 'card__action'}
          aria-label={active ? 'Остановить трекинг' : 'Начать трекинг'}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            if (active) onStop(active.id)
            else onStart()
          }}
        >
          {active ? <Stop size={16} /> : <Play size={16} />}
        </button>
      )}
      <div className="card__progress">
        <ProgressBar percent={percent} />
      </div>
    </div>
  )
}
