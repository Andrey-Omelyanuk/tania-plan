import { Fragment, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  TRAINING_DAYS,
  TrainingEngine,
  newTrainingExercise,
  newTrainingWorkout,
  setTrainingSetValue,
  trainingWeekValue,
  type TrainingExercise,
  type TrainingWorkout,
} from '../../domain'
import { newId } from '../../data/ids'
import { useBackClose } from '../backStack'
import { EmptyState, Field, Sheet } from '../components'
import { ChevronRight, Close, Copy, Plus, Trash } from '../icons'

export function TrainingScreen({
  workouts,
  onSaveWorkout,
  onDeleteWorkout,
  onStartWorkoutTraining,
}: {
  workouts: readonly TrainingWorkout[]
  onSaveWorkout: (workout: TrainingWorkout) => void
  onDeleteWorkout: (workoutId: string) => void
  onStartWorkoutTraining: (workout: TrainingWorkout) => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ workoutId: string; weekIndex: number } | null>(null)
  const openWorkout = openId ? workouts.find((workout) => workout.id === openId) ?? null : null
  const focusWorkout = focus ? workouts.find((workout) => workout.id === focus.workoutId) ?? null : null
  useBackClose(focus !== null, () => setFocus(null))

  const createWorkout = () =>
    onSaveWorkout(newTrainingWorkout({ id: newId(), exerciseId: newId(), number: workouts.length + 1 }))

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
          <div className="training__list">
            {workouts.map((workout) => {
              const day = TRAINING_DAYS.find(([value]) => value === workout.dayOfWeek)?.[1] ?? 'Пн'
              return (
                <button
                  type="button"
                  key={workout.id}
                  className="training-card"
                  onClick={() => setOpenId(workout.id)}
                >
                  <span className="training-card__body">
                    <span className="training-card__title">{workout.title || 'Тренировка'}</span>
                    <span className="training-card__meta">
                      {day} · упражнений: {workout.exercises.length} · недель: {workout.weekCount}
                    </span>
                  </span>
                  <ChevronRight size={20} />
                </button>
              )
            })}
          </div>
          <button type="button" className="button button--wide training__add-workout" onClick={createWorkout}>
            <Plus size={18} /> Добавить тренировку
          </button>
        </>
      )}

      {openWorkout && (
        <WorkoutEditor
          key={openWorkout.id}
          workout={openWorkout}
          onClose={() => setOpenId(null)}
          onSave={onSaveWorkout}
          onDelete={() => {
            onDeleteWorkout(openWorkout.id)
            setOpenId(null)
          }}
          onTrain={(weekIndex) => {
            onStartWorkoutTraining(openWorkout)
            setFocus({ workoutId: openWorkout.id, weekIndex })
          }}
        />
      )}

      {focusWorkout && focus && (
        <div className="training-focus" role="dialog" aria-modal="true" aria-label="Тренировка">
          <button
            type="button"
            className="icon-button training-focus__close"
            aria-label="Закрыть тренировку"
            onClick={() => setFocus(null)}
          >
            <Close size={22} />
          </button>
          <div className="training-focus__scroll">
            <TrainingTable
              workout={focusWorkout}
              weekIndex={Math.min(focus.weekIndex, focusWorkout.weekCount - 1)}
              onSetCell={(exerciseId, field, setIndex, value) => {
                const weekIndex = Math.min(focus.weekIndex, focusWorkout.weekCount - 1)
                onSaveWorkout(
                  TrainingEngine.addNextWeekIfComplete(
                    setTrainingSetValue(focusWorkout, exerciseId, weekIndex, field, setIndex, value),
                  ),
                )
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function WorkoutEditor({
  workout,
  onClose,
  onSave,
  onDelete,
  onTrain,
}: {
  workout: TrainingWorkout
  onClose: () => void
  onSave: (workout: TrainingWorkout) => void
  onDelete: () => void
  onTrain: (weekIndex: number) => void
}) {
  const [activeWeek, setActiveWeek] = useState(0)
  const [menuExerciseId, setMenuExerciseId] = useState<string | null>(null)
  const weeks = Array.from({ length: workout.weekCount }, (_, index) => index)
  const menuExercise = menuExerciseId
    ? workout.exercises.find((exercise) => exercise.id === menuExerciseId) ?? null
    : null
  const menuNumber = menuExercise ? workout.exercises.findIndex((exercise) => exercise.id === menuExercise.id) + 1 : 1

  const commit = (next: TrainingWorkout) => {
    const extended = TrainingEngine.addNextWeekIfComplete(next)
    if (extended.weekCount > next.weekCount) setActiveWeek(extended.weekCount - 1)
    onSave(extended)
  }
  const update = (patch: Partial<TrainingWorkout>) => commit({ ...workout, ...patch })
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

  return (
    <Sheet open full title={workout.title || 'Тренировка'} onClose={onClose}>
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

      <div className="training-weeks" role="tablist" aria-label="Недели тренировки">
        {weeks.map((week) => (
          <button
            key={week}
            type="button"
            role="tab"
            aria-selected={week === activeWeek}
            className={week === activeWeek ? 'training-week is-active' : 'training-week'}
            onClick={() => setActiveWeek(week)}
          >
            Неделя {week + 1}
          </button>
        ))}
      </div>

      {activeWeek > 0 && (
        <button
          type="button"
          className="text-button training__copy-week"
          onClick={() => commit(TrainingEngine.copyPreviousWeekWeights(workout, activeWeek))}
        >
          <Copy size={16} /> Скопировать кг с прошлой недели
        </button>
      )}

      <TrainingTable
        workout={workout}
        weekIndex={activeWeek}
        onSetCell={(exerciseId, field, setIndex, value) =>
          commit(setTrainingSetValue(workout, exerciseId, activeWeek, field, setIndex, value))
        }
        onSetSets={(exerciseId, sets) =>
          updateExercise(exerciseId, (current) => ({ ...current, sets }))
        }
        onSetReference={(exerciseId, reference) =>
          updateExercise(exerciseId, (current) => ({ ...current, reference }))
        }
        onExerciseLongPress={setMenuExerciseId}
      />

      <p className="training__hint">
        Долгое нажатие на упражнение — изменить текст или удалить. Когда все вес и повторы недели заполнены,
        появится следующая неделя.
      </p>

      <button type="button" className="button button--primary button--wide training__start" onClick={() => onTrain(activeWeek)}>
        Тренироваться
      </button>
      <button type="button" className="button button--wide training__add-exercise" onClick={addExercise}>
        <Plus size={16} /> Добавить упражнение
      </button>

      {menuExercise && (
        <ExerciseMenu
          key={menuExercise.id}
          exercise={menuExercise}
          number={menuNumber}
          onClose={() => setMenuExerciseId(null)}
          onRename={(name) => {
            updateExercise(menuExercise.id, (current) => ({ ...current, name }))
            setMenuExerciseId(null)
          }}
          onDelete={() => {
            removeExercise(menuExercise.id)
            setMenuExerciseId(null)
          }}
        />
      )}
    </Sheet>
  )
}

function TrainingTable({
  workout,
  weekIndex,
  onSetCell,
  onSetSets,
  onSetReference,
  onExerciseLongPress,
}: {
  workout: TrainingWorkout
  weekIndex: number
  onSetCell: (exerciseId: string, field: 'weights' | 'reps', setIndex: number, value: string) => void
  onSetSets?: (exerciseId: string, sets: number) => void
  onSetReference?: (exerciseId: string, reference: string) => void
  onExerciseLongPress?: (exerciseId: string) => void
}) {
  const maxSets = TrainingEngine.maxSets(workout)
  const setIndexes = Array.from({ length: maxSets }, (_, index) => index)
  const editable = onSetSets !== undefined && onSetReference !== undefined && onExerciseLongPress !== undefined

  return (
    <div className="training-scroll">
      <table
        className="training-table"
        aria-label={`Таблица тренировки «${workout.title || 'Тренировка'}», неделя ${weekIndex + 1}`}
      >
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
              Неделя {weekIndex + 1}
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
                    {onExerciseLongPress ? (
                      <ExerciseNameButton
                        number={number}
                        name={exercise.name}
                        onLongPress={() => onExerciseLongPress(exercise.id)}
                      />
                    ) : (
                      <span className="training__exercise-name training__exercise-name--static">
                        {exercise.name || 'Название упражнения'}
                      </span>
                    )}
                  </td>
                  <td rowSpan={2} className="training-table__sets-cell">
                    {editable ? (
                      <input
                        className="training__input training__input--sets"
                        inputMode="numeric"
                        aria-label={`Подходы упражнения ${number}`}
                        value={exercise.sets}
                        onChange={(event) => {
                          const digits = event.target.value.replace(/[^\d]/g, '')
                          const sets = digits === '' ? 0 : Math.min(Number(digits), 20)
                          onSetSets!(exercise.id, sets)
                        }}
                      />
                    ) : (
                      <span className="training__static-value">{exercise.sets}</span>
                    )}
                  </td>
                  <td rowSpan={2} className="training-table__reference-cell">
                    {editable ? (
                      <input
                        className="training__input"
                        aria-label={`Ориентир упражнения ${number}`}
                        placeholder="Коммент"
                        value={exercise.reference}
                        onChange={(event) => onSetReference!(exercise.id, event.target.value)}
                      />
                    ) : (
                      <span className="training__static-value">{exercise.reference || '—'}</span>
                    )}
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
                          value={trainingWeekValue(exercise, 'weights', weekIndex, setIndex)}
                          onChange={(event) =>
                            onSetCell(exercise.id, 'weights', setIndex, event.target.value)
                          }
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
                          value={trainingWeekValue(exercise, 'reps', weekIndex, setIndex)}
                          onChange={(event) =>
                            onSetCell(exercise.id, 'reps', setIndex, event.target.value)
                          }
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
  )
}

function ExerciseNameButton({
  number,
  name,
  onLongPress,
}: {
  number: number
  name: string
  onLongPress: () => void
}) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const clear = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    start.current = null
  }

  const pointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    start.current = { x: event.clientX, y: event.clientY }
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      navigator.vibrate?.(15)
      onLongPress()
    }, 450)
  }

  return (
    <button
      type="button"
      className="training__exercise-name"
      aria-label={`Упражнение ${number}: ${name || 'без названия'}`}
      title="Долгое нажатие — изменить или удалить"
      onPointerDown={pointerDown}
      onPointerMove={(event) => {
        const origin = start.current
        if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8) clear()
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onPointerLeave={clear}
      onContextMenu={(event) => {
        event.preventDefault()
        clear()
        onLongPress()
      }}
    >
      {name || 'Название упражнения'}
    </button>
  )
}

function ExerciseMenu({
  exercise,
  number,
  onClose,
  onRename,
  onDelete,
}: {
  exercise: TrainingExercise
  number: number
  onClose: () => void
  onRename: (name: string) => void
  onDelete: () => void
}) {
  const [mode, setMode] = useState<'actions' | 'rename'>('actions')
  const [text, setText] = useState(exercise.name)

  return (
    <Sheet
      open
      title={mode === 'actions' ? exercise.name || `Упражнение ${number}` : 'Изменить текст'}
      onClose={onClose}
      footer={
        mode === 'rename' ? (
          <>
            <button type="button" className="button" onClick={() => setMode('actions')}>
              Назад
            </button>
            <button type="button" className="button button--primary" onClick={() => onRename(text.trim())}>
              Сохранить
            </button>
          </>
        ) : undefined
      }
    >
      {mode === 'actions' ? (
        <>
          <button type="button" className="button button--wide" onClick={() => setMode('rename')}>
            Изменить текст
          </button>
          <button type="button" className="button button--danger button--wide" onClick={onDelete}>
            Удалить
          </button>
        </>
      ) : (
        <Field label="Название упражнения">
          <input className="input" autoFocus value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
      )}
    </Sheet>
  )
}
