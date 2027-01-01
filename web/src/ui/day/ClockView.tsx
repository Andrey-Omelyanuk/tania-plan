import { useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  DayClock,
  TrackingEngine,
  formatMinuteOfDay,
  minuteOfDayAt,
  type ClockArc,
  type DayTimeline,
  type Point,
  type Task,
  type TrackingSession,
} from '../../domain'
import {
  IMPORTANCE_LABEL,
  formatCoefficient,
  formatMinutes,
  pluralTasks,
  taskAccentColor,
} from '../format'
import { timeZone } from '../PlannerContext'
import { TrackingButton, type TimelineActions } from './Timeline'
import { useLongPressDrag } from './useLongPressDrag'

// Drawing units of the SVG viewBox; the clock scales to the screen width.
const SIZE = 300
const CENTER: Point = { x: SIZE / 2, y: SIZE / 2 }
const FACE_RADIUS = 124
const LABEL_RADIUS = 138
const OUTER_RING_RADIUS = 108
const INNER_LIMIT = 46
const RING_WIDTH = 14
const RING_GAP = 4

/** The waking part of the day as one circle, with the day's tasks listed under it by start time. */
export function ClockView({
  timeline,
  isToday,
  now,
  actions,
  subtasksByParent,
}: {
  timeline: DayTimeline
  isToday: boolean
  now: number
  actions: TimelineActions
  subtasksByParent?: ReadonlyMap<string, Task[]>
}) {
  const face = useMemo(() => DayClock.build(timeline), [timeline])
  const { wakeMinute: wake, sleepMinute: sleep } = face
  const svgRef = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<{ taskId: string; degrees: number } | null>(null)
  const nowMinute = minuteOfDayAt(now, timeZone)
  const showNow = isToday && nowMinute >= wake && nowMinute <= sleep

  // Many overlapping tasks squeeze the rings rather than reaching into the center text.
  const step = Math.min(RING_WIDTH + RING_GAP, (OUTER_RING_RADIUS - INNER_LIMIT) / Math.max(face.ringCount, 1))
  const ringWidth = Math.max(step - RING_GAP, 3)

  const centerOnScreen = (): Point => {
    const box = svgRef.current?.getBoundingClientRect()
    return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : CENTER
  }

  const startOf = (arc: ClockArc, degrees: number) =>
    DayClock.draggedStart({
      startMinute: arc.task.startMinute ?? wake,
      durationMinutes: arc.task.durationMinutes,
      degrees,
      wakeMinute: wake,
      sleepMinute: sleep,
    })

  const dragged = drag && face.arcs.find((a) => a.task.id === drag.taskId)
  const draggedStart = dragged ? startOf(dragged, drag.degrees) : null

  return (
    <div className="clock-view">
      <svg
        ref={svgRef}
        className="clock"
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        data-testid="clock"
        role="group"
        aria-label={`Часы бодрствования ${formatMinuteOfDay(wake)}–${formatMinuteOfDay(sleep)}`}
      >
        <circle className="clock__face" cx={CENTER.x} cy={CENTER.y} r={FACE_RADIUS} />
        <path
          className="clock__night"
          d={arcPath(-14, 14, FACE_RADIUS - 9)}
          aria-hidden="true"
        />
        <text
          className="clock__night-label"
          x={CENTER.x}
          y={CENTER.y - FACE_RADIUS + 12}
          textAnchor="middle"
        >
          ночь
        </text>
        {face.hourMarks.map((minute) => {
          const angle = DayClock.angleOf(minute, wake, sleep)
          const outer = DayClock.point(angle, FACE_RADIUS, CENTER)
          const inner = DayClock.point(angle, FACE_RADIUS - 7, CENTER)
          const label = DayClock.point(angle, LABEL_RADIUS, CENTER)
          return (
            <g key={minute} className="clock__mark" data-testid="clock-mark">
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
              <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central">
                {minute / 60}
              </text>
            </g>
          )
        })}
        {face.arcs.map((arc) => {
          const radius = OUTER_RING_RADIUS - arc.ring * step
          const isDragged = drag?.taskId === arc.task.id
          const start = isDragged && draggedStart !== null ? draggedStart : null
          return (
            <ClockArcPath
              key={arc.task.id}
              arc={
                start === null
                  ? arc
                  : {
                      ...arc,
                      startAngle: DayClock.angleOf(start, wake, sleep),
                      endAngle: DayClock.angleOf(Math.min(start + arc.task.durationMinutes, sleep), wake, sleep),
                    }
              }
              radius={radius}
              width={ringWidth}
              active={actions.activeByTask.get(arc.task.id) ?? null}
              dragging={isDragged}
              centerOnScreen={centerOnScreen}
              onClick={() => actions.onTaskClick(arc.task.id)}
              onDragChange={(degrees) => setDrag(degrees === null ? null : { taskId: arc.task.id, degrees })}
              onDrop={(degrees) => {
                setDrag(null)
                const newStart = startOf(arc, degrees)
                if (newStart !== arc.task.startMinute) actions.onMoveTask(arc.task.id, newStart)
              }}
            />
          )
        })}
        {showNow && <ClockHand angle={DayClock.angleOf(nowMinute, wake, sleep)} />}
        <ClockCenter
          dragged={
            dragged && draggedStart !== null
              ? `${formatMinuteOfDay(draggedStart)}–${formatMinuteOfDay(draggedStart + dragged.task.durationMinutes)}`
              : null
          }
          nowText={showNow ? formatMinuteOfDay(nowMinute) : null}
          leftText={showNow ? `до отбоя ${formatMinutes(sleep - nowMinute)}` : null}
          countText={pluralTasks(face.arcs.length)}
        />
      </svg>

      <div className="clock-legend" aria-label="Обозначения на циферблате">
        <span className="clock-legend__item">
          <i className="clock-legend__swatch clock-legend__swatch--done" /> Выполнено
        </span>
        <span className="clock-legend__item">
          <i className="clock-legend__swatch clock-legend__swatch--missed" /> Пропуск
        </span>
        <span className="clock-legend__item">
          <i className="clock-legend__swatch clock-legend__swatch--now" /> Идёт трекинг
        </span>
        <span
          className="clock-legend__item"
          title={`Сон и ночь ${formatMinuteOfDay(sleep)}–${formatMinuteOfDay(wake)} не входят в круг бодрствования`}
        >
          <i className="clock-legend__swatch clock-legend__swatch--night" /> Ночь {formatMinuteOfDay(sleep)}–
          {formatMinuteOfDay(wake)}
        </span>
      </div>
      <p className="clock-legend__hint">
        Цвет дуги — важность задачи: важная {formatCoefficient('IMPORTANT')}, обычная{' '}
        {formatCoefficient('NORMAL')}, неважная {formatCoefficient('UNIMPORTANT')}, ЗОЖ{' '}
        {formatCoefficient('HEALTH')}.
      </p>

      <div className="clock-list" data-testid="clock-list" aria-label="Задачи дня по времени">
        {timeline.tasks.length === 0 && (
          <div className="day-empty">
            <span>На этот день задач нет.</span>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('day-add-toggle')?.click()}
            >
              Добавить задачу
            </button>
          </div>
        )}
        {timeline.tasks.map(({ task }) => {
          const active = actions.activeByTask.get(task.id) ?? null
          const start = task.startMinute ?? 0
          const state = task.notDone ? 'is-not-done' : task.completed ? 'is-completed' : active ? 'is-tracking' : ''
          const overtime = active ? TrackingEngine.overtimeMinutes(active, task, now, timeZone) : 0
          const activeElapsed = active ? TrackingEngine.elapsedMinutes(active, now) : 0
          const fixedMinutes = actions.actualMinutesOf(task.id)
          const subtasks = subtasksByParent?.get(task.id) ?? []
          return (
            <div
              key={task.id}
              className={`clock-row importance-${task.importance.toLowerCase()} ${state}`}
              style={{ '--task-color': taskAccentColor(task) } as CSSProperties}
              role="button"
              tabIndex={0}
              aria-label={`${task.title}, ${formatMinuteOfDay(start)}`}
              title={`${task.title} · ${IMPORTANCE_LABEL[task.importance]} ${formatCoefficient(task.importance)} · ${
                task.completed ? 'выполнено' : task.notDone ? 'пропущено' : active ? 'идёт трекинг' : 'запланировано'
              }`}
              onClick={() => actions.onTaskClick(task.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') actions.onTaskClick(task.id)
              }}
            >
              <div className="clock-row__main">
                <span className="clock-row__time">
                  {formatMinuteOfDay(start)}–{formatMinuteOfDay(start + task.durationMinutes)}
                </span>
                <span className="clock-row__title">{task.title}</span>
                <span className={`clock-row__importance importance-${task.importance.toLowerCase()}`}>
                  {IMPORTANCE_LABEL[task.importance]} {formatCoefficient(task.importance)}
                </span>
                {(active || fixedMinutes > 0) && (
                  <span className="card__elapsed">
                    {formatMinutes(fixedMinutes + activeElapsed)}
                    {active && overtime > 0 ? ` (+${formatMinutes(overtime)})` : ''}
                  </span>
                )}
                {!task.completed && !task.notDone && (
                  <TrackingButton
                    active={active}
                    onStart={() => actions.onStartTracking(task.id)}
                    onStop={(sessionId) => actions.onStopTracking(sessionId)}
                  />
                )}
              </div>
              {subtasks.length > 0 && (
                <div className="clock-row__subtasks">
                  {subtasks.map((subtask) => (
                    <span
                      key={subtask.id}
                      className={
                        subtask.completed || subtask.notDone
                          ? 'clock-row__subtask is-done'
                          : 'clock-row__subtask'
                      }
                    >
                      <span aria-hidden="true">{subtask.completed ? '✓' : subtask.notDone ? '✕' : '○'}</span>
                      {subtask.title || 'Без названия'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ClockArcPath({
  arc,
  radius,
  width,
  active,
  dragging,
  centerOnScreen,
  onClick,
  onDragChange,
  onDrop,
}: {
  arc: ClockArc
  radius: number
  width: number
  active: TrackingSession | null
  dragging: boolean
  centerOnScreen: () => Point
  onClick: () => void
  onDragChange: (degrees: number | null) => void
  onDrop: (degrees: number) => void
}) {
  const { task } = arc
  // Turned degrees add up move by move, so a drag across the top keeps its direction.
  const turned = useRef({ last: 0, total: 0 })
  const gesture = useLongPressDrag<SVGPathElement>({
    onTap: onClick,
    onDragStart: (start) => {
      turned.current = { last: DayClock.angleAt(start, centerOnScreen()), total: 0 }
      onDragChange(0)
    },
    onDrag: (_start, current) => {
      const angle = DayClock.angleAt(current, centerOnScreen())
      turned.current.total += DayClock.turn(turned.current.last, angle)
      turned.current.last = angle
      onDragChange(turned.current.total)
    },
    onDrop: () => onDrop(turned.current.total),
    onCancel: () => onDragChange(null),
  })
  const state = task.notDone ? 'is-not-done' : task.completed ? 'is-completed' : active ? 'is-tracking' : ''
  const statusText = task.completed ? 'выполнено' : task.notDone ? 'пропуск' : active ? 'идёт трекинг' : 'запланировано'

  return (
    <path
      ref={gesture.ref}
      d={arcPath(arc.startAngle, arc.endAngle, radius)}
      className={`clock__arc importance-${task.importance.toLowerCase()} ${state} ${dragging ? 'is-dragging' : ''}`}
      style={{ '--task-color': taskAccentColor(task) } as CSSProperties}
      strokeWidth={width}
      role="button"
      tabIndex={0}
      aria-label={`${task.title}, ${formatMinuteOfDay(task.startMinute ?? 0)}`}
      data-task-id={task.id}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onClick()
      }}
      {...gesture.props}
    >
      <title>
        {task.title}: {formatMinuteOfDay(task.startMinute ?? 0)}–
        {formatMinuteOfDay((task.startMinute ?? 0) + task.durationMinutes)} · {statusText} ·{' '}
        {IMPORTANCE_LABEL[task.importance]} {formatCoefficient(task.importance)}
      </title>
    </path>
  )
}

function ClockHand({ angle }: { angle: number }) {
  // The hand starts outside the center text, so it never crosses the time written there.
  const base = DayClock.point(angle, INNER_LIMIT - 4, CENTER)
  const tip = DayClock.point(angle, FACE_RADIUS - 2, CENTER)
  return (
    <g className="clock__hand" data-testid="now-marker" aria-hidden="true">
      <line x1={base.x} y1={base.y} x2={tip.x} y2={tip.y} />
      <circle cx={tip.x} cy={tip.y} r={4} />
    </g>
  )
}

function ClockCenter({
  dragged,
  nowText,
  leftText,
  countText,
}: {
  dragged: string | null
  nowText: string | null
  leftText: string | null
  countText: string
}) {
  const main = dragged ?? nowText ?? countText
  const sub = dragged ? null : nowText ? leftText : null
  return (
    <g className="clock__center">
      <text className="clock__center-main" x={CENTER.x} y={sub ? CENTER.y - 6 : CENTER.y} textAnchor="middle" dominantBaseline="central">
        {main}
      </text>
      {sub && (
        <text className="clock__center-sub" x={CENTER.x} y={CENTER.y + 16} textAnchor="middle" dominantBaseline="central">
          {sub}
        </text>
      )}
    </g>
  )
}

/** SVG path of a clockwise arc; a tiny task still gets a visible sliver, a full day stops short of a closed loop. */
function arcPath(startAngle: number, endAngle: number, radius: number): string {
  const sweep = Math.min(Math.max(endAngle - startAngle, 0.8), 359.9)
  const from = DayClock.point(startAngle, radius, CENTER)
  const to = DayClock.point(startAngle + sweep, radius, CENTER)
  const large = sweep > 180 ? 1 : 0
  return `M ${from.x.toFixed(2)} ${from.y.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${to.x.toFixed(2)} ${to.y.toFixed(2)}`
}
