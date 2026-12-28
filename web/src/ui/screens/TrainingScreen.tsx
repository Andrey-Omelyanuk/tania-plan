import { Fragment } from 'react'
import {
  TRAINING_DAYS,
  TrainingEngine,
  newTrainingExercise,
  newTrainingWorkout,
  type TrainingExercise,
  type TrainingWorkout,
} from '../../domain'
import { newId } from '../../data/ids'
import { EmptyState } from '../components'
import { Close, Plus, Trash } from '../icons'

export function TrainingScreen({
  workouts,
  onSaveWorkout,
  onDeleteWorkout,
}: {
  workouts: readonly TrainingWorkout[]
  onSaveWorkout: (workout: TrainingWorkout) => void
  onDeleteWorkout: (workoutId: string) => void
}) {
  const createWorkout = () =>
    onSaveWorkout(
      newTrainingWorkout({ id: newId(), exerciseId: newId(), number: workouts.length + 1 }),
    )

  return (
    <div className="training">
      {workouts.length === 0 ? (
        <>
          <EmptyState title="Тренировок пока нет" text="Создайте первую тренировку и добавьте упражнения." />
          <button type="button" className="button button--primary button--wide" onClick={createWorkout}>
            <Plus size={18} /> Создать тренировку
          </button>
        </>
      ) : (
        <>
          {workouts.map((workout) => (
            <WorkoutBlock
              key={workout.id}
              workout={workout}
              onSave={onSaveWorkout}
              onDelete={() => onDeleteWorkout(workout.id)}
            />
          ))}
          <button type="button" className="button button--wide training__add-workout" onClick={createWorkout}>
            <Plus size={18} /> Добавить тренировку
          </button>
        </>
      )}
    </div>
  )
}

function WorkoutBlock({
  workout,
  onSave,
  onDelete,
}: {
  workout: TrainingWorkout
  onSave: (workout: TrainingWorkout) => void
  onDelete: () => void
}) {
  const maxSets = TrainingEngine.maxSets(workout)
  const setIndexes = Array.from({ length: maxSets }, (_, index) => index)

  const update = (patch: Partial<TrainingWorkout>) => onSave({ ...workout, ...patch })
  const updateExercise = (exerciseId: string, updater: (exercise: TrainingExercise) => TrainingExercise) =>
    update({
      exercises: workout.exercises.map((exercise) =>
        exercise.id === exerciseId ? updater(exercise) : exercise,
      ),
    })
  const removeExercise = (exerciseId: string) =>
    update({ exercises: workout.exercises.filter((exercise) => exercise.id !== exerciseId) })
  const addExercise = () =>
    update({ exercises: [...workout.exercises, newTrainingExercise(newId())] })
  const setCell = (exercise: TrainingExercise, field: 'weights' | 'reps', index: number, value: string) => {
    const next = [...exercise[field]]
    while (next.length <= index) next.push('')
    next[index] = value
    updateExercise(exercise.id, (current) => ({ ...current, [field]: next }))
  }

  return (
    <section className="training-workout" aria-label={workout.title || 'Тренировка'}>
      <header className="training-workout__header">
        <input
          className="input training-workout__title"
          aria-label="Название тренировки"
          value={workout.title}
          onChange={(event) => update({ title: event.target.value })}
        />
        <label className="training-workout__day">
          <span>День недели</span>
          <select
            className="input"
            aria-label="День недели"
            value={workout.dayOfWeek}
            onChange={(event) => update({ dayOfWeek: Number(event.target.value) })}
          >
            {TRAINING_DAYS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="icon-button training-workout__delete"
          aria-label={`Удалить тренировку «${workout.title || 'Тренировка'}»`}
          onClick={onDelete}
        >
          <Trash size={19} />
        </button>
      </header>

      <div className="training-scroll">
        <table className="training-table" aria-label={`Таблица тренировки «${workout.title || 'Тренировка'}»`}>
          <thead>
            <tr>
              <th rowSpan={2} scope="col" className="training-table__col-name">
                Упражнение
              </th>
              <th rowSpan={2} scope="col" className="training-table__col-sets">
                Подходы
              </th>
              <th rowSpan={2} scope="col" className="training-table__col-reference">
                Ориентир
              </th>
              <th colSpan={maxSets} scope="colgroup">
                Неделя 1
              </th>
            </tr>
            <tr>
              {setIndexes.map((index) => (
                <th key={index} scope="col">
                  {index + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {workout.exercises.map((exercise, exerciseIndex) => {
              const number = exerciseIndex + 1
              return (
                <Fragment key={exercise.id}>
                  <tr>
                    <td rowSpan={2} className="training-table__exercise-cell">
                      <div className="training-table__name-wrap">
                        <input
                          className="training__input"
                          aria-label={`Упражнение ${number}`}
                          placeholder="Название упражнения"
                          value={exercise.name}
                          onChange={(event) =>
                            updateExercise(exercise.id, (current) => ({ ...current, name: event.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="training-table__remove"
                          aria-label={`Удалить упражнение ${number}`}
                          onClick={() => removeExercise(exercise.id)}
                        >
                          <Close size={14} />
                        </button>
                      </div>
                    </td>
                    <td rowSpan={2} className="training-table__sets-cell">
                      <input
                        className="training__input training__input--sets"
                        inputMode="numeric"
                        aria-label={`Подходы упражнения ${number}`}
                        value={exercise.sets}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/[^\d]/g, '')
                          const sets = digits === '' ? 0 : Math.min(Number(digits), 20)
                          updateExercise(exercise.id, (current) => ({ ...current, sets }))
                        }}
                      />
                    </td>
                    <td rowSpan={2} className="training-table__reference-cell">
                      <input
                        className="training__input"
                        aria-label={`Ориентир упражнения ${number}`}
                        placeholder="Коммент"
                        value={exercise.reference}
                        onChange={(event) =>
                          updateExercise(exercise.id, (current) => ({ ...current, reference: event.target.value }))
                        }
                      />
                    </td>
                    {setIndexes.map((setIndex) => {
                      const active = setIndex < exercise.sets
                      return active ? (
                        <td key={setIndex} className="training__set-cell is-active">
                          <input
                            className="training__input training__input--cell"
                            inputMode="decimal"
                            aria-label={`Вес, упражнение ${number}, подход ${setIndex + 1}`}
                            placeholder="кг"
                            value={exercise.weights[setIndex] ?? ''}
                            onChange={(event) => setCell(exercise, 'weights', setIndex, event.target.value)}
                          />
                        </td>
                      ) : (
                        <td key={setIndex} className="training__set-cell is-unused" />
                      )
                    })}
                  </tr>
                  <tr>
                    {setIndexes.map((setIndex) => {
                      const active = setIndex < exercise.sets
                      return active ? (
                        <td key={setIndex} className="training__set-cell is-active">
                          <input
                            className="training__input training__input--cell"
                            inputMode="numeric"
                            aria-label={`Повторы, упражнение ${number}, подход ${setIndex + 1}`}
                            placeholder="повт"
                            value={exercise.reps[setIndex] ?? ''}
                            onChange={(event) => setCell(exercise, 'reps', setIndex, event.target.value)}
                          />
                        </td>
                      ) : (
                        <td key={setIndex} className="training__set-cell is-unused" />
                      )
                    })}
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <button type="button" className="button training__add-exercise" onClick={addExercise}>
        <Plus size={16} /> Добавить упражнение
      </button>
    </section>
  )
}
