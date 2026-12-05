import type { DayTimeline } from './dayTimeline'
import type { Task } from './model'

export interface Point {
  readonly x: number
  readonly y: number
}

/** A task on the waking-hours clock: an arc on one ring, angles in degrees clockwise from the top. */
export interface ClockArc {
  readonly task: Task
  /** 0 is the outer ring; overlapping tasks move inwards, like lanes on the timeline. */
  readonly ring: number
  readonly startAngle: number
  readonly endAngle: number
}

export interface ClockFace {
  readonly wakeMinute: number
  readonly sleepMinute: number
  /** Minutes of the day that get a hour mark. */
  readonly hourMarks: number[]
  readonly arcs: ClockArc[]
  readonly ringCount: number
}

// One turn of the clock is the waking part of the day, not 12 or 24 hours: sleep is never drawn,
// so bedtime closes the circle exactly where waking up starts it, at the top.
export const DayClock = {
  build(timeline: DayTimeline): ClockFace {
    const { wakeMinute, sleepMinute } = timeline
    const angle = (minute: number) => DayClock.angleOf(minute, wakeMinute, sleepMinute)
    return {
      wakeMinute,
      sleepMinute,
      hourMarks: DayClock.hourMarks(wakeMinute, sleepMinute),
      // A task reaching past waking hours is cut at the edge, as the timeline cuts its card.
      arcs: timeline.tasks.map((item) => ({
        task: item.task,
        ring: item.lane,
        startAngle: angle(Math.max(item.startMinute, wakeMinute)),
        endAngle: angle(Math.min(item.startMinute + item.durationMinutes, sleepMinute)),
      })),
      ringCount: timeline.laneCount,
    }
  },

  /** Wake is 0°, sleep is 360°. */
  angleOf(minute: number, wakeMinute: number, sleepMinute: number): number {
    return ((minute - wakeMinute) / span(wakeMinute, sleepMinute)) * 360
  },

  /** How many minutes of the waking day a turn by `degrees` stands for. */
  minutesFor(degrees: number, wakeMinute: number, sleepMinute: number): number {
    return (degrees / 360) * span(wakeMinute, sleepMinute)
  },

  /** Every whole hour of waking time. Bedtime gets no mark of its own: it falls on the wake-up mark. */
  hourMarks(wakeMinute: number, sleepMinute: number): number[] {
    const marks: number[] = []
    for (let minute = Math.ceil(wakeMinute / 60) * 60; minute < sleepMinute; minute += 60) marks.push(minute)
    return marks
  },

  /** Screen point at an angle: 0° is straight up, angles grow clockwise (screen y grows downwards). */
  point(angle: number, radius: number, center: Point): Point {
    const radians = (angle * Math.PI) / 180
    return { x: center.x + radius * Math.sin(radians), y: center.y - radius * Math.cos(radians) }
  },

  /** The angle of a screen point around the center, in the convention of `point`, within [0, 360). */
  angleAt(point: Point, center: Point): number {
    const degrees = (Math.atan2(point.x - center.x, center.y - point.y) * 180) / Math.PI
    return (degrees + 360) % 360
  },

  /** Start of a task whose arc was turned by `degrees`: on the 5-minute grid and inside waking hours. */
  draggedStart(args: {
    startMinute: number
    durationMinutes: number
    degrees: number
    wakeMinute: number
    sleepMinute: number
  }): number {
    const { startMinute, durationMinutes, degrees, wakeMinute, sleepMinute } = args
    const moved = Math.round(DayClock.minutesFor(degrees, wakeMinute, sleepMinute) / DRAG_SNAP_MINUTES) * DRAG_SNAP_MINUTES
    const latest = Math.max(sleepMinute - durationMinutes, wakeMinute)
    return Math.min(Math.max(startMinute + moved, wakeMinute), latest)
  },

  /** The shorter way round from one angle to another, so dragging across the top does not jump a turn. */
  turn(from: number, to: number): number {
    return ((((to - from + 180) % 360) + 360) % 360) - 180
  },
}

const DRAG_SNAP_MINUTES = 5

function span(wakeMinute: number, sleepMinute: number): number {
  return Math.max(sleepMinute - wakeMinute, 1)
}
