import { describe, expect, test } from 'vitest'
import { TrainingEngine, newTrainingExercise, newTrainingWorkout } from './index'

describe('TrainingEngine', () => {
  test('число столбцов недели равно наибольшему числу подходов', () => {
    const workout = newTrainingWorkout({ id: 'w', exerciseId: 'e1', number: 1 })
    expect(TrainingEngine.maxSets(workout)).toBe(3)

    const withSecond = {
      ...workout,
      exercises: [workout.exercises[0]!, newTrainingExercise('e2', 6)],
    }
    expect(TrainingEngine.maxSets(withSecond)).toBe(6)

    const fewer = { ...workout, exercises: [newTrainingExercise('e1', 2)] }
    expect(TrainingEngine.maxSets(fewer)).toBe(2)
  })
})
