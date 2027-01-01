import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  TrackingEngine,
  formatMinuteOfDay,
  minuteOfDayAt,
  type DayTimeline,
  type TimelineTask,
  type TrackingSession,
} from '../../domain'
import { ProgressBar } from '../components'
import {
  IMPORTANCE_LABEL,
  formatCoefficient,
  formatMinutes,
  taskAccentColor,
} from '../format'
import { Play, Stop } from '../icons'
import { timeZone } from '../PlannerContext'
import { useLongPressDrag } from './useLongPressDrag'

export type Orientation = 'vertical' | 'horizontal'

// Horizontal cards are laid side by side along time, so they need more room per minute than the
// vertical ones to fit a title next to the tracking button.
const PX_PER_MINUTE: Record<Orientation, number> = { vertical: 1.2, horizontal: 3 }
const MIN_CARD_LENGTH: Record<Orientation, number> = { vertical: 30, horizontal: 44 }
const LANE_HEIGHT = 60
const LANE_GAP = 6
const LABELS_HEIGHT = 22
const DRAG_SNAP_MINUTES = 5

export interface TimelineActions {
  percentOf: (taskId: string) => number
  actualMinutesOf: (taskId: string) => number
  activeByTask: Map<string, TrackingSession>
  onTaskClick: (taskId: string) => void
  onStartTracking: (taskId: string) => void
  onStopTracking: (sessionId: string) => void
  onMoveTask: (taskId: string, startMinute: number) => void
}

export function Timeline({
  orientation,
  timeline,
  isToday,
  now,
  actions,
}: {
  orientation: Orientation
  timeline: DayTimeline
  isToday: boolean
  now: number
  actions: TimelineActions
}) {
  const { wakeMinute: wake, sleepMinute: sleep } = timeline
  const scale = PX_PER_MINUTE[orientation]
  const length = Math.max(sleep - wake, 60) * scale
  const nowMinute = minuteOfDayAt(now, timeZone)
  const showNow = isToday && nowMinute >= wake && nowMinute <= sleep
  const nowOffset = (nowMinute - wake) * scale
  const rootRef = useRef<HTMLDivElement>(null)

  const hours: number[] = []
  for (let minute = Math.ceil(wake / 60) * 60; minute <= sleep; minute += 60) hours.push(minute)

  // Opening today's plan lands on the current hour instead of the morning.
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!showNow || !root) return
    if (orientation === 'horizontal') {
      // Only scroll when "now" is past the first screen; otherwise the day's start stays visible.
      if (nowOffset > root.clientWidth * 0.6) root.scrollLeft = Math.max(nowOffset - root.clientWidth * 0.35, 0)
      return
    }
    const screen = root.closest('.screen')
    if (!screen) return
    // The grid sits below the sticky header and the "без времени" list, so measure where it starts.
    const gridTop = root.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop
    const nowY = gridTop + nowOffset
    if (nowY > screen.clientHeight * 0.6) screen.scrollTo({ top: Math.max(nowY - screen.clientHeight * 0.35, 0) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline.date, orientation])

  const cards = timeline.tasks.map((item) => (
    <TimelineCard
      key={item.task.id}
      orientation={orientation}
      item={item}
      laneCount={timeline.laneCount}
      wake={wake}
      sleep={sleep}
      active={actions.activeByTask.get(item.task.id) ?? null}
      now={now}
      percent={actions.percentOf(item.task.id)}
      fixedMinutes={actions.actualMinutesOf(item.task.id)}
      onClick={() => actions.onTaskClick(item.task.id)}
      onStart={() => actions.onStartTracking(item.task.id)}
      onStop={(sessionId) => actions.onStopTracking(sessionId)}
      onMove={(start) => actions.onMoveTask(item.task.id, start)}
    />
  ))
  const empty = timeline.tasks.length === 0 && (
    <div className={orientation === 'vertical' ? 'timeline__empty' : 'day-empty'}>
      <span>На этот день задач нет.</span>
      <button
        type="button"
        className="button button--small"
        aria-label="Добавить задачу в день"
        onClick={() => document.getElementById('day-add-toggle')?.click()}
      >
        Добавить задачу
      </button>
    </div>
  )

  if (orientation === 'horizontal') {
    const height = LABELS_HEIGHT + timeline.laneCount * (LANE_HEIGHT + LANE_GAP)
    return (
      <>
        {empty}
        <div className="htimeline" ref={rootRef} data-testid="timeline" data-orientation="horizontal">
          <div className="htimeline__track" style={{ width: length, height }}>
            {hours.map((minute) => (
              <div key={minute} className="htimeline__label" style={{ left: (minute - wake) * scale }}>
                {formatMinuteOfDay(minute)}
              </div>
            ))}
            {hours.map((minute) => (
              <div key={minute} className="htimeline__line" style={{ left: (minute - wake) * scale }} />
            ))}
            {cards}
            {showNow && (
              <div className="htimeline__now" style={{ left: nowOffset }} data-testid="now-marker" aria-hidden="true" />
            )}
          </div>
        </div>
      </>
    )
  }

  return (
    <div className="timeline" style={{ height: length }} ref={rootRef} data-testid="timeline" data-orientation="vertical">
      <div className="timeline__labels">
        {hours.map((minute) => (
          <div key={minute} className="timeline__label" style={{ top: (minute - wake) * scale }}>
            {formatMinuteOfDay(minute)}
          </div>
        ))}
      </div>
      <div className="timeline__grid">
        {hours.map((minute) => (
          <div key={minute} className="timeline__line" style={{ top: (minute - wake) * scale }} />
        ))}
        {empty}
        {cards}
        {showNow && (
          <div className="timeline__now" style={{ top: nowOffset }} data-testid="now-marker" aria-hidden="true" />
        )}
      </div>
    </div>
  )
}

function TimelineCard({
  orientation,
  item,
  laneCount,
  wake,
  sleep,
  active,
  now,
  percent,
  fixedMinutes,
  onClick,
  onStart,
  onStop,
  onMove,
}: {
  orientation: Orientation
  item: TimelineTask
  laneCount: number
  wake: number
  sleep: number
  active: TrackingSession | null
  now: number
  percent: number
  fixedMinutes: number
  onClick: () => void
  onStart: () => void
  onStop: (sessionId: string) => void
  onMove: (startMinute: number) => void
}) {
  const { task } = item
  const scale = PX_PER_MINUTE[orientation]
  const [dragMinutes, setDragMinutes] = useState<number | null>(null)
  const latestStart = Math.max(sleep - item.durationMinutes, wake)
  const clampStart = (minute: number) => Math.min(Math.max(minute, wake), latestStart)

  const drag = useLongPressDrag<HTMLDivElement>({
    onTap: onClick,
    onDragStart: () => setDragMinutes(0),
    onDrag: (start, current) => {
      const px = orientation === 'vertical' ? current.y - start.y : current.x - start.x
      setDragMinutes(Math.round(px / scale / DRAG_SNAP_MINUTES) * DRAG_SNAP_MINUTES)
    },
    onDrop: () => {
      const newStart = clampStart(item.startMinute + (dragMinutes ?? 0))
      setDragMinutes(null)
      if (newStart !== item.startMinute) onMove(newStart)
    },
    onCancel: () => setDragMinutes(null),
  })

  const visibleStart = Math.min(Math.max(item.startMinute, wake), Math.max(sleep - 1, wake))
  const visibleEnd = Math.min(Math.max(item.startMinute + item.durationMinutes, wake + 1), sleep)
  const shownStart = dragMinutes === null ? visibleStart : clampStart(item.startMinute + dragMinutes)
  const offset = (shownStart - wake) * scale
  const extent = Math.max((visibleEnd - visibleStart) * scale, MIN_CARD_LENGTH[orientation])
  const style: CSSProperties =
    orientation === 'vertical'
      ? {
          top: offset,
          height: extent,
          width: `calc(${100 / laneCount}% - 4px)`,
          left: `calc(${(100 / laneCount) * item.lane}%)`,
        }
      : {
          left: offset,
          width: extent - 3,
          top: LABELS_HEIGHT + item.lane * (LANE_HEIGHT + LANE_GAP),
          height: LANE_HEIGHT,
        }
  const compact = orientation === 'vertical' && extent < 52

  const state = task.notDone ? 'is-not-done' : task.completed ? 'is-completed' : active ? 'is-tracking' : ''
  const activeElapsed = active ? TrackingEngine.elapsedMinutes(active, now) : 0
  const totalMinutes = fixedMinutes + activeElapsed
  const overtime = active ? TrackingEngine.overtimeMinutes(active, task, now, timeZone) : 0
  const timeText =
    dragMinutes !== null
      ? `${formatMinuteOfDay(shownStart)}–${formatMinuteOfDay(shownStart + item.durationMinutes)}`
      : `${formatMinuteOfDay(item.startMinute)}–${formatMinuteOfDay(item.startMinute + item.durationMinutes)}`

  return (
    <div
      ref={drag.ref}
      className={[
        'card',
        `importance-${task.importance.toLowerCase()}`,
        state,
        orientation === 'horizontal' ? 'is-horizontal' : '',
        dragMinutes !== null ? 'is-dragging' : '',
        compact ? 'is-compact' : '',
      ].join(' ')}
      style={{ ...style, '--task-color': taskAccentColor(task) } as CSSProperties}
      role="button"
      tabIndex={0}
      aria-label={`${task.title}, ${formatMinuteOfDay(item.startMinute)}`}
      title={`${task.title} · ${IMPORTANCE_LABEL[task.importance]} ${formatCoefficient(task.importance)} · ${timeText}`}
      data-task-id={task.id}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onClick()
      }}
      {...drag.props}
    >
      <div className="card__content">
        <div className="card__title">{task.title}</div>
        <div className="card__time">
          {timeText}
          {(active || fixedMinutes > 0) && (
            <span className="card__elapsed">
              {' · '}
              {formatMinutes(totalMinutes)}
              {active && overtime > 0 ? ` (+${formatMinutes(overtime)})` : ''}
            </span>
          )}
        </div>
        <span className={`card__tag card__tag--${task.importance.toLowerCase()}`}>
          {IMPORTANCE_LABEL[task.importance]} {formatCoefficient(task.importance)}
        </span>
      </div>
      {!task.completed && !task.notDone && (
        <TrackingButton active={active} onStart={onStart} onStop={onStop} />
      )}
      <div className="card__progress">
        <ProgressBar percent={percent} />
      </div>
    </div>
  )
}

export function TrackingButton({
  active,
  onStart,
  onStop,
}: {
  active: TrackingSession | null
  onStart: () => void
  onStop: (sessionId: string) => void
}) {
  return (
    <button
      className={active ? 'card__action is-stop' : 'card__action'}
      aria-label={active ? 'Остановить трекинг' : 'Начать трекинг'}
      // The card's long-press drag must not start from the button.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        if (active) onStop(active.id)
        else onStart()
      }}
    >
      {active ? <Stop size={16} /> : <Play size={16} />}
    </button>
  )
}
