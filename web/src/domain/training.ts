export const TRAINING_DAYS: ReadonlyArray<readonly [number, string]> = [
  [1, 'Пн'],
  [2, 'Вт'],
  [3, 'Ср'],
  [4, 'Чт'],
  [5, 'Пт'],
  [6, 'Сб'],
  [7, 'Вс'],
]

export interface TrainingExercise {
  readonly id: string
  readonly name: string
  readonly sets: number
  /** Reference/comment shown in the left part of the row. */
  readonly reference: string
  /** Weight in kg per set, kept as typed text. */
  readonly weights: string[]
  /** Repetitions per set, kept as typed text. */
  readonly reps: string[]
}

export interface TrainingWorkout {
  readonly id: string
  readonly title: string
  /** ISO weekday 1..7, chosen in the header. */
  readonly dayOfWeek: number
  readonly exercises: TrainingExercise[]
}

export function newTrainingExercise(id: string, sets = 3): TrainingExercise {
  return { id, name: '', sets, reference: '', weights: [], reps: [] }
}

export function newTrainingWorkout(args: {
  id: string
  exerciseId: string
  number: number
}): TrainingWorkout {
  return {
    id: args.id,
    title: `Тренировка ${args.number}`,
    dayOfWeek: 1,
    exercises: [newTrainingExercise(args.exerciseId)],
  }
}

export const TrainingEngine = {
  /** Columns in the week block equal the largest number of sets among exercises. */
  maxSets(workout: TrainingWorkout): number {
    return workout.exercises.reduce((max, exercise) => Math.max(max, exercise.sets), 0) || 1
  },
}
