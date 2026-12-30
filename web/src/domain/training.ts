import { isoDayOfWeek, type LocalDate } from './dates'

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
}

export function newTrainingExercise(id: string, sets = 3): TrainingExercise {
  return { id, name: '', kind: 'STRENGTH', sets, reference: '', weights: [], reps: [], marks: [] }
}

export function newTrainingWorkout(args: {
  id: string
  exerciseId: string
  number: number
  dayOfWeek?: number
}): TrainingWorkout {
  return {
    id: args.id,
    title: `Тренировка ${args.number}`,
    dayOfWeek: args.dayOfWeek ?? 1,
    exercises: [newTrainingExercise(args.exerciseId)],
    weekCount: 1,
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

  /** Card summary: which week is current, filled share and whether the plan is done or missed. */
  progress(workout: TrainingWorkout, today: LocalDate): TrainingProgress {
    const totalWeeks = Math.max(workout.weekCount, 1)
    const cellsByWeek = Array.from({ length: totalWeeks }, (_, index) => weekCells(workout, index))
    const completedWeeks = cellsByWeek.filter(
      (cells) => cells.total > 0 && cells.done === cells.total,
    ).length
    const partialIndex = cellsByWeek.findIndex(
      (cells) => cells.done > 0 && cells.done < cells.total,
    )
    let lastFilledIndex = -1
    cellsByWeek.forEach((cells, index) => {
      if (cells.total > 0 && cells.done === cells.total) lastFilledIndex = index
    })

    let currentWeek = 1
    let weekPercent = 0
    let status: TrainingStatus = 'PLANNED'
    if (partialIndex >= 0) {
      const cells = cellsByWeek[partialIndex]!
      currentWeek = partialIndex + 1
      weekPercent = Math.round((cells.done / cells.total) * 100)
    } else if (lastFilledIndex >= 0) {
      // The next empty week is created automatically; the card should still celebrate
      // the week that was actually filled instead of turning it into "missed".
      currentWeek = lastFilledIndex + 1
      weekPercent = 100
      status = 'DONE'
    } else if (isoDayOfWeek(today) > workout.dayOfWeek) {
      status = 'MISSED'
    }

    return { completedWeeks, currentWeek, totalWeeks, weekPercent, status }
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
