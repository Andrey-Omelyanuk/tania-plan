import { describe, expect, test } from 'vitest'
import { TrainingEngine, newTrainingExercise, newTrainingWorkout, type TrainingWorkout } from './index'

function workoutWith(exercises = [newTrainingExercise('e1', 3)]): TrainingWorkout {
  return { ...newTrainingWorkout({ id: 'w', exerciseId: 'e1', number: 1 }), exercises }
}

describe('TrainingEngine', () => {
  test('число столбцов недели равно наибольшему числу подходов', () => {
    const workout = newTrainingWorkout({ id: 'w', exerciseId: 'e1', number: 1 })
    expect(TrainingEngine.maxSets(workout)).toBe(3)

    const withSecond = { ...workout, exercises: [workout.exercises[0]!, newTrainingExercise('e2', 6)] }
    expect(TrainingEngine.maxSets(withSecond)).toBe(6)

    expect(TrainingEngine.maxSets(workoutWith([newTrainingExercise('e1', 2)]))).toBe(2)
  })

  test('когда неделя заполнена, появляется следующая неделя', () => {
    const filled: TrainingWorkout = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
    }
    expect(TrainingEngine.addNextWeekIfComplete(filled).weekCount).toBe(2)

    const notFilled: TrainingWorkout = {
      ...filled,
      exercises: [{ ...filled.exercises[0]!, reps: [[]] }],
    }
    expect(TrainingEngine.addNextWeekIfComplete(notFilled).weekCount).toBe(1)
  })

  test('в последующей неделе можно скопировать вес с прошлой недели', () => {
    const workout = workoutWith([
      {
        ...newTrainingExercise('e1', 2),
        weights: [['20', '25']],
        reps: [['8', '6']],
      },
    ])

    const copied = TrainingEngine.copyPreviousWeekWeights(workout, 1)

    expect(copied.exercises[0]!.weights[1]).toEqual(['20', '25'])
    expect(copied.exercises[0]!.reps[1]).toBeUndefined()
  })
})
