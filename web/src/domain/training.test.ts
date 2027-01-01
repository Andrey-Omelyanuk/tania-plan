import { describe, expect, test } from 'vitest'
import {
  TrainingEngine,
  localDate,
  nextTrainingMark,
  newTrainingExercise,
  newTrainingWorkout,
  setTrainingMark,
  type TrainingWorkout,
} from './index'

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

  test('прогресс тренировки показывает текущую неделю, процент и статус', () => {
    const filled = workoutWith([
      {
        ...newTrainingExercise('e1', 1),
        weights: [['20']],
        reps: [['8']],
      },
    ])
    const progress = TrainingEngine.progress({ ...filled, weekCount: 2 }, '2026-11-09')
    expect(progress).toMatchObject({
      completedWeeks: 1,
      currentWeek: 1,
      totalWeeks: 2,
      weekPercent: 100,
      status: 'DONE',
    })

    const empty = workoutWith([{ ...newTrainingExercise('e1', 1), weights: [['']], reps: [['']] }])
    expect(TrainingEngine.progress(empty, '2026-11-11').status).toBe('MISSED')
  })

  test('заполненная неделя показывает выполнено, даже если день тренировки уже прошёл', () => {
    const tuesdayFilled = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
      dayOfWeek: 2,
      weekCount: 2,
    }
    // Today is Wednesday, the workout day was Tuesday, but the week has data.
    expect(TrainingEngine.progress(tuesdayFilled, '2026-11-11')).toMatchObject({
      currentWeek: 1,
      weekPercent: 100,
      status: 'DONE',
    })
  })

  test('частично заполненная тренировка не считается пропущенной', () => {
    const partial = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['']],
        },
      ]),
      dayOfWeek: 2,
    }
    expect(TrainingEngine.progress(partial, '2026-11-11')).toMatchObject({
      weekPercent: 50,
      status: 'PLANNED',
    })
  })

  test('введённый хотя бы один подход в текущей неделе показывает выполнено', () => {
    const partial = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 3),
          weights: [['20', '', '']],
          reps: [['8', '', '']],
        },
      ]),
      dayOfWeek: 2,
    }
    expect(TrainingEngine.progress(partial, '2026-11-11')).toMatchObject({
      weekPercent: 33,
      status: 'DONE',
    })
  })

  test('для кардио достаточно заполнить минуты или километры', () => {
    const cardio = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          kind: 'CARDIO' as const,
          weights: [['30']],
          reps: [['']],
        },
      ]),
      dayOfWeek: 2,
    }
    expect(TrainingEngine.progress(cardio, '2026-11-11')).toMatchObject({
      weekPercent: 50,
      status: 'DONE',
    })
  })

  test('скопированный вес без повторов в новой неделе не делает её выполненной', () => {
    const workout = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20'], ['25']],
          reps: [['8'], ['']],
        },
      ]),
      dayOfWeek: 3,
      weekCount: 2,
      startDate: localDate(2026, 12, 28),
      startDateVersion: 2,
    }
    expect(TrainingEngine.progress(workout, localDate(2027, 1, 4))).toMatchObject({
      currentWeek: 2,
      status: 'PLANNED',
    })
    expect(TrainingEngine.inferStartDate(workout, localDate(2026, 12, 30))).toBe(
      localDate(2026, 12, 28),
    )
  })

  test('вчерашняя тренировка четверга с данными в пятницу показывает выполнено', () => {
    const thursday = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
      dayOfWeek: 4,
      weekCount: 2,
      startDate: localDate(2026, 12, 28),
      startDateVersion: 2,
    }
    expect(TrainingEngine.progress(thursday, localDate(2027, 1, 1))).toMatchObject({
      currentWeek: 1,
      status: 'DONE',
    })
  })

  test('старая дата старта без версии не сдвигает заполненную неделю на прошлую', () => {
    const thursday = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
      dayOfWeek: 4,
      weekCount: 2,
      startDate: localDate(2026, 12, 21),
    }
    expect(TrainingEngine.progress(thursday, localDate(2027, 1, 1))).toMatchObject({
      currentWeek: 1,
      status: 'DONE',
    })
  })

  test('заполненная тренировка остаётся выполненной до конца календарной недели', () => {
    const wednesday = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
      dayOfWeek: 3,
      weekCount: 2,
      startDate: localDate(2026, 12, 28),
      startDateVersion: 2,
    }
    // 30 December is still the calendar week of 28 December.
    expect(TrainingEngine.progress(wednesday, localDate(2026, 12, 30))).toMatchObject({
      currentWeek: 1,
      totalWeeks: 2,
      weekPercent: 100,
      status: 'DONE',
    })
  })

  test('в следующую календарную неделю статус снова запланирован', () => {
    const wednesday = {
      ...workoutWith([
        {
          ...newTrainingExercise('e1', 1),
          weights: [['20']],
          reps: [['8']],
        },
      ]),
      dayOfWeek: 3,
      weekCount: 2,
      startDate: localDate(2026, 12, 28),
      startDateVersion: 2,
    }
    // Monday 4 January 2027 starts a new calendar week: week 2 is empty and planned.
    expect(TrainingEngine.progress(wednesday, localDate(2027, 1, 4))).toMatchObject({
      currentWeek: 2,
      totalWeeks: 2,
      weekPercent: 0,
      status: 'PLANNED',
    })
  })

  test('ОФП отмечается галочкой или крестиком', () => {
    const exercise = { ...newTrainingExercise('e1', 1), kind: 'OFP' as const }
    const workout = workoutWith([exercise])
    const marked = setTrainingMark(workout, 'e1', 0, 0, nextTrainingMark(''))
    expect(marked.exercises[0]!.marks[0]![0]).toBe('✓')
    expect(nextTrainingMark('✓')).toBe('✗')
    expect(nextTrainingMark('✗')).toBe('')
    expect(TrainingEngine.addNextWeekIfComplete(marked).weekCount).toBe(2)
  })
})
