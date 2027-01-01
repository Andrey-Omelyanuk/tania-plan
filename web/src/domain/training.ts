import { daysBetween, isoDayOfWeek, plusDays, type LocalDate } from './dates'
import { Periods } from './periods'

export const TRAINING_DAYS: ReadonlyArray<readonly [number, string]> = [
  [1, 'Пн'],
  [2, 'Вт'],
  [3, 'Ср'],
  [4, 'Чт'],
  [5, 'Пт'],
  [6, 'Сб'],
  [7, 'Вс'],
]

export type TrainingExerciseKind = 'STRENGTH' | 'CARDIO' | 'OFP'
export const TRAINING_EXERCISE_KINDS: readonly TrainingExerciseKind[] = ['STRENGTH', 'CARDIO', 'OFP']
export const TRAINING_KIND_LABEL: Record<TrainingExerciseKind, string> = {
  STRENGTH: 'Обычное',
  CARDIO: 'Кардио',
  OFP: 'ОФП',
}

export interface TrainingExercise {
  readonly id: string
  readonly name: string
  readonly kind: TrainingExerciseKind
  readonly sets: number
  /** Reference/comment shown in the left part of the row. */
  readonly reference: string
  /** [week][set] weight in kg (or minutes for cardio), kept as typed text. */
  readonly weights: string[][]
  /** [week][set] repetitions (or kilometers for cardio), kept as typed text. */
  readonly reps: string[][]
  /** [week][set] OFP mark: '✓', '✗' or empty. */
  readonly marks: string[][]
}

export interface TrainingWorkout {
  readonly id: string
  readonly title: string
  /** ISO weekday 1..7, chosen in the header. */
  readonly dayOfWeek: number
  readonly exercises: TrainingExercise[]
  readonly weekCount: number
  /** Monday of the calendar week that holds week 1. */
  readonly startDate?: LocalDate
  /** True when startDate is final (created explicitly or migrated once). */
  readonly startDateVerified?: boolean
  /** Version 2 anchors the start week when the first real training data appears. */
  readonly startDateVersion?: number
}

export function newTrainingExercise(id: string, sets = 3): TrainingExercise {
  return { id, name: '', kind: 'STRENGTH', sets, reference: '', weights: [], reps: [], marks: [] }
}

export function newTrainingWorkout(args: {
  id: string
  exerciseId: string
  number: number
  dayOfWeek?: number
  startDate?: LocalDate
}): TrainingWorkout {
  return {
    id: args.id,
    title: `Тренировка ${args.number}`,
    dayOfWeek: args.dayOfWeek ?? 1,
    exercises: [newTrainingExercise(args.exerciseId)],
    weekCount: 1,
    ...(args.startDate
      ? { startDate: args.startDate, startDateVerified: true, startDateVersion: 2 }
      : {}),
  }
}

export function setTrainingMark(
  workout: TrainingWorkout,
  exerciseId: string,
  weekIndex: number,
  setIndex: number,
  value: string,
): TrainingWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => {
      if (exercise.id !== exerciseId) return exercise
      const matrix = exercise.marks.map((week) => [...week])
      while (matrix.length <= weekIndex) matrix.push([])
      const values = [...(matrix[weekIndex] ?? [])]
      while (values.length <= setIndex) values.push('')
      values[setIndex] = value
      matrix[weekIndex] = values
      return { ...exercise, marks: matrix }
    }),
  }
}

export function nextTrainingMark(current: string): string {
  if (current === '✓') return '✗'
  if (current === '✗') return ''
  return '✓'
}

export function trainingWeekValue(
  exercise: TrainingExercise,
  field: 'weights' | 'reps',
  weekIndex: number,
  setIndex: number,
): string {
  return exercise[field][weekIndex]?.[setIndex] ?? ''
}

export function setTrainingSetValue(
  workout: TrainingWorkout,
  exerciseId: string,
  weekIndex: number,
  field: 'weights' | 'reps',
  setIndex: number,
  value: string,
): TrainingWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => {
      if (exercise.id !== exerciseId) return exercise
      const matrix = exercise[field].map((week) => [...week])
      while (matrix.length <= weekIndex) matrix.push([])
      const values = [...(matrix[weekIndex] ?? [])]
      while (values.length <= setIndex) values.push('')
      values[setIndex] = value
      matrix[weekIndex] = values
      return { ...exercise, [field]: matrix }
    }),
  }
}

export function trainingWeekMark(
  exercise: TrainingExercise,
  weekIndex: number,
  setIndex: number,
): string {
  return exercise.marks[weekIndex]?.[setIndex] ?? ''
}

function weekCells(workout: TrainingWorkout, weekIndex: number): { done: number; total: number } {
  let done = 0
  let total = 0
  for (const exercise of workout.exercises) {
    if (exercise.sets <= 0) continue
    for (let setIndex = 0; setIndex < exercise.sets; setIndex += 1) {
      if (exercise.kind === 'OFP') {
        total += 1
        if (trainingWeekMark(exercise, weekIndex, setIndex) !== '') done += 1
      } else {
        total += 2
        if (trainingWeekValue(exercise, 'weights', weekIndex, setIndex).trim() !== '') done += 1
        if (trainingWeekValue(exercise, 'reps', weekIndex, setIndex).trim() !== '') done += 1
      }
    }
  }
  return { done, total }
}

function weekIsFilled(workout: TrainingWorkout, weekIndex: number): boolean {
  const cells = weekCells(workout, weekIndex)
  return cells.total > 0 && cells.done === cells.total
}

/** At least one exercise set actually recorded (both value and reps, or an OFP mark). */
function weekHasTraining(workout: TrainingWorkout, weekIndex: number): boolean {
  return workout.exercises.some((exercise) => {
    if (exercise.sets <= 0) return false
    for (let setIndex = 0; setIndex < exercise.sets; setIndex += 1) {
      if (exercise.kind === 'OFP') {
        if (trainingWeekMark(exercise, weekIndex, setIndex) !== '') return true
      } else if (exercise.kind === 'CARDIO') {
        if (
          trainingWeekValue(exercise, 'weights', weekIndex, setIndex).trim() !== '' ||
          trainingWeekValue(exercise, 'reps', weekIndex, setIndex).trim() !== ''
        ) {
          return true
        }
      } else if (
        trainingWeekValue(exercise, 'weights', weekIndex, setIndex).trim() !== '' &&
        trainingWeekValue(exercise, 'reps', weekIndex, setIndex).trim() !== ''
      ) {
        return true
      }
    }
    return false
  })
}

export type TrainingStatus = 'DONE' | 'PLANNED' | 'MISSED'

export interface TrainingProgress {
  readonly completedWeeks: number
  readonly currentWeek: number
  readonly totalWeeks: number
  readonly weekPercent: number
  readonly status: TrainingStatus
}

export const TrainingEngine = {
  /** Columns in the week block equal the largest number of sets among exercises. */
  maxSets(workout: TrainingWorkout): number {
    return workout.exercises.reduce((max, exercise) => Math.max(max, exercise.sets), 0) || 1
  },

  /** Once the last week is completely filled, the next week appears automatically. */
  addNextWeekIfComplete(workout: TrainingWorkout): TrainingWorkout {
    if (workout.weekCount >= 52) return workout
    if (!weekIsFilled(workout, workout.weekCount - 1)) return workout
    return { ...workout, weekCount: workout.weekCount + 1 }
  },

  weekIsFilled(workout: TrainingWorkout, weekIndex: number): boolean {
    return weekIsFilled(workout, weekIndex)
  },

  /**
   * Start week for files saved before startDate existed. A filled recent week is treated as
   * the current calendar week if its weekday has already passed, otherwise as last week.
   */
  hasAnyData(workout: TrainingWorkout): boolean {
    for (let index = 0; index < Math.max(workout.weekCount, 1); index += 1) {
      if (weekCells(workout, index).done > 0) return true
    }
    return false
  },

  inferStartDate(workout: TrainingWorkout, today: LocalDate): LocalDate {
    const currentWeekStart = Periods.range('WEEK', today).start
    let lastFilledIndex = -1
    let lastAnyIndex = -1
    for (let index = 0; index < Math.max(workout.weekCount, 1); index += 1) {
      const cells = weekCells(workout, index)
      if (cells.done > 0) lastAnyIndex = index
      if (weekHasTraining(workout, index)) lastFilledIndex = index
    }
    // Copied weights without reps in the auto-created next week should not shift the
    // calendar start: prefer the latest week with real training data.
    const referenceIndex = lastFilledIndex >= 0 ? lastFilledIndex : lastAnyIndex
    if (referenceIndex < 0) return currentWeekStart
    // The latest filled week is the current calendar week. Do not guess from the weekday:
    // a workout for Thursday can be filled earlier in the same week.
    return plusDays(currentWeekStart, -referenceIndex * 7)
  },

  /**
   * Card summary by calendar week: only the week that contains `today` decides the state.
   * A filled current week stays done until the next calendar week starts; then the new
   * empty week is planned again.
   */
  progress(workout: TrainingWorkout, today: LocalDate): TrainingProgress {
    const todayWeekStart = Periods.range('WEEK', today).start
    const storedStart =
      workout.startDateVersion === 2 && workout.startDate
        ? workout.startDate
        : TrainingEngine.inferStartDate(workout, today)
    const startWeek = Periods.range('WEEK', storedStart).start
    const calendarIndex = Math.max(0, Math.floor(daysBetween(startWeek, todayWeekStart) / 7))
    const totalWeeks = Math.max(workout.weekCount, calendarIndex + 1)
    const cellsByWeek = Array.from({ length: totalWeeks }, (_, index) => weekCells(workout, index))
    const completedWeeks = cellsByWeek.filter(
      (cells) => cells.total > 0 && cells.done === cells.total,
    ).length
    const cells = cellsByWeek[calendarIndex] ?? { done: 0, total: 0 }
    const weekPercent = cells.total === 0 ? 0 : Math.round((cells.done / cells.total) * 100)

    let status: TrainingStatus = 'PLANNED'
    if ((cells.total > 0 && cells.done === cells.total) || weekHasTraining(workout, calendarIndex)) {
      status = 'DONE'
    } else if (cells.done > 0) {
      // Partial data (for example copied weights only) is not a missed workout either.
      status = 'PLANNED'
    } else if (isoDayOfWeek(today) > workout.dayOfWeek) {
      status = 'MISSED'
    }

    return {
      completedWeeks,
      currentWeek: calendarIndex + 1,
      totalWeeks,
      weekPercent,
      status,
    }
  },

  /** Copies the previous week's kg values into the current week, keeping reps empty. */
  copyPreviousWeekWeights(workout: TrainingWorkout, weekIndex: number): TrainingWorkout {
    if (weekIndex <= 0) return workout
    return {
      ...workout,
      exercises: workout.exercises.map((exercise) => {
        const previous = exercise.weights[weekIndex - 1] ?? []
        const copied = Array.from({ length: exercise.sets }, (_, setIndex) => previous[setIndex] ?? '')
        const weights = [...exercise.weights]
        while (weights.length <= weekIndex) weights.push([])
        weights[weekIndex] = copied
        return { ...exercise, weights }
      }),
    }
  },
}
