import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  TRAINING_DAYS,
  TRAINING_EXERCISE_KINDS,
  TRAINING_KIND_LABEL,
  TrainingEngine,
  dateOf,
  isoDayOfWeek,
  newTrainingExercise,
  newTrainingWorkout,
  nextTrainingMark,
  setTrainingMark,
  setTrainingSetValue,
  trainingWeekMark,
  trainingWeekValue,
  type TrainingExercise,
  type TrainingExerciseKind,
  type TrainingWorkout,
} from '../../domain'
import { newId } from '../../data/ids'
import { useBackClose } from '../backStack'
import { EmptyState, Field, ProgressBar, Segmented, Sheet } from '../components'
import { timeZone, useNow } from '../PlannerContext'
import { ChevronRight, Close, Copy, Plus, Trash } from '../icons'

function workoutNumber(title: string): number {
  const matches = [...title.matchAll(/\d+/g)]
  return matches.length > 0 ? Number(matches[matches.length - 1]![0]) : Number.POSITIVE_INFINITY
}

function sortedWorkouts(workouts: readonly TrainingWorkout[]): TrainingWorkout[] {
  return [...workouts].sort((first, second) => {
    if (first.dayOfWeek !== second.dayOfWeek) return first.dayOfWeek - second.dayOfWeek
    const firstNumber = workoutNumber(first.title)
    const secondNumber = workoutNumber(second.title)
    if (firstNumber !== secondNumber) return firstNumber - secondNumber
    return first.title.localeCompare(second.title, 'ru')
  })
}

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
  const now = useNow()
  const today = dateOf(now, timeZone)
  const todayDay = isoDayOfWeek(today)
  const ordered = sortedWorkouts(workouts)
  const openWorkout = openId ? workouts.find((workout) => workout.id === openId) ?? null : null
  const focusWorkout = focus ? workouts.find((workout) => workout.id === focus.workoutId) ?? null : null
  useBackClose(focus !== null, () => setFocus(null))

  const hasToday = ordered.some((workout) => workout.dayOfWeek === todayDay)
  const nearestDay = hasToday
    ? todayDay
    : ordered.length === 0
      ? null
      : [...new Set(ordered.map((workout) => workout.dayOfWeek))].sort(
          (first, second) =>
            ((first - todayDay + 7) % 7 || 7) - ((second - todayDay + 7) % 7 || 7),
        )[0] ?? null

  const createWorkout = () => {
    const numbers = workouts.map((workout) => workoutNumber(workout.title)).filter((value) => Number.isFinite(value))
    const nextNumber = (numbers.length > 0 ? Math.max(...numbers) : 0) + 1
    const last = ordered[ordered.length - 1]
    const dayOfWeek = last ? (last.dayOfWeek % 7) + 1 : 1
    onSaveWorkout(
      newTrainingWorkout({
        id: newId(),
        exerciseId: newId(),
        number: nextNumber,
        dayOfWeek,
      }),
    )
  }

  return (
    <div className="training">
      {workouts.length === 0 ? (
        <EmptyState
          title="Тренировок пока нет"
          text="Создайте первую тренировку и добавьте упражнения."
          actions={[{ label: 'Создать тренировку', onClick: createWorkout }]}
        />
      ) : (
        <>
          <div className="training__list">
            {ordered.map((workout) => {
              const day = TRAINING_DAYS.find(([value]) => value === workout.dayOfWeek)?.[1] ?? 'Пн'
              const progress = TrainingEngine.progress(workout, today)
              const isToday = workout.dayOfWeek === todayDay
              const isNearest = !hasToday && workout.dayOfWeek === nearestDay
              const statusLabel =
                progress.status === 'DONE'
                  ? 'Выполнено'
                  : progress.status === 'MISSED'
                    ? 'Пропущено'
                    : 'Запланировано'
              return (
                <button
                  type="button"
                  key={workout.id}
                  className={[
                    'training-card',
                    isToday ? 'is-today' : '',
                    isNearest ? 'is-nearest' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setOpenId(workout.id)}
                >
                  <span className="training-card__body">
                    <span className="training-card__top">
                      <span className="training-card__title">
                        {day} · {workout.title || 'Тренировка'}
                      </span>
                      {(isToday || isNearest) && (
                        <span className="tag training-card__badge">
                          {isToday ? 'Сегодня' : 'Ближайшая'}
                        </span>
                      )}
                    </span>
                    <span className="training-card__meta">
                      Неделя {progress.currentWeek} из {progress.totalWeeks} · упражнений:{' '}
                      {workout.exercises.length}
                    </span>
                    <span className="training-card__progress-row">
                      <span className={`tag training-status training-status--${progress.status.toLowerCase()}`}>
                        {statusLabel}
                      </span>
                      <span className="training-card__progress-value">{progress.weekPercent}%</span>
                    </span>
                    <span className="training-card__progress">
                      <ProgressBar
                        percent={progress.weekPercent}
                        label={`Прогресс тренировки «${workout.title || 'Тренировка'}»`}
                      />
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
              onSetMark={(exerciseId, setIndex, value) => {
                const weekIndex = Math.min(focus.weekIndex, focusWorkout.weekCount - 1)
                onSaveWorkout(
                  TrainingEngine.addNextWeekIfComplete(setTrainingMark(focusWorkout, exerciseId, weekIndex, setIndex, value)),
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
  const [exerciseDialog, setExerciseDialog] = useState<{
    exerciseId: string
    mode: 'actions' | 'rename'
  } | null>(null)
  const weeks = Array.from({ length: workout.weekCount }, (_, index) => index)
  const dialogExercise = exerciseDialog
    ? workout.exercises.find((exercise) => exercise.id === exerciseDialog.exerciseId) ?? null
    : null
  const dialogNumber = dialogExercise
    ? workout.exercises.findIndex((exercise) => exercise.id === dialogExercise.id) + 1
    : 1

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
        onSetMark={(exerciseId, setIndex, value) =>
          commit(setTrainingMark(workout, exerciseId, activeWeek, setIndex, value))
        }
        onSetSets={(exerciseId, sets) =>
          updateExercise(exerciseId, (current) => ({ ...current, sets }))
        }
        onSetReference={(exerciseId, reference) =>
          updateExercise(exerciseId, (current) => ({ ...current, reference }))
        }
        onNameTap={(exerciseId) => setExerciseDialog({ exerciseId, mode: 'rename' })}
        onNameLongPress={(exerciseId) => setExerciseDialog({ exerciseId, mode: 'actions' })}
      />

      <p className="training__hint">
        Короткое нажатие на упражнение — изменить текст, долгое — изменить тип или удалить. Когда все поля
        недели заполнены, появится следующая неделя.
      </p>

      <button
        type="button"
        className="button button--primary button--wide training__start"
        onClick={() => onTrain(activeWeek)}
      >
        Тренироваться
      </button>
      <button type="button" className="button button--wide training__add-exercise" onClick={addExercise}>
        <Plus size={16} /> Добавить упражнение
      </button>

      {dialogExercise && exerciseDialog && (
        <ExerciseMenu
          key={`${dialogExercise.id}:${exerciseDialog.mode}`}
          exercise={dialogExercise}
          number={dialogNumber}
          initialMode={exerciseDialog.mode}
          onClose={() => setExerciseDialog(null)}
          onRename={(name) => {
            updateExercise(dialogExercise.id, (current) => ({ ...current, name }))
            setExerciseDialog(null)
          }}
          onChangeKind={(kind) => {
            updateExercise(dialogExercise.id, (current) => ({ ...current, kind }))
            setExerciseDialog(null)
          }}
          onDelete={() => {
            removeExercise(dialogExercise.id)
            setExerciseDialog(null)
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
  onSetMark,
  onSetSets,
  onSetReference,
  onNameTap,
  onNameLongPress,
}: {
  workout: TrainingWorkout
  weekIndex: number
  onSetCell: (exerciseId: string, field: 'weights' | 'reps', setIndex: number, value: string) => void
  onSetMark: (exerciseId: string, setIndex: number, value: string) => void
  onSetSets?: (exerciseId: string, sets: number) => void
  onSetReference?: (exerciseId: string, reference: string) => void
  onNameTap?: (exerciseId: string) => void
  onNameLongPress?: (exerciseId: string) => void
}) {
  const maxSets = TrainingEngine.maxSets(workout)
  const setIndexes = Array.from({ length: maxSets }, (_, index) => index)
  const editable = onSetSets !== undefined && onSetReference !== undefined && onNameLongPress !== undefined
  const maxReferenceLength = workout.exercises.reduce(
    (max, exercise) =>
      Math.max(
        max,
        ...exercise.reference.split('\n').map((line) => line.trim().length),
      ),
    0,
  )
  const referenceWidth = Math.min(170, Math.max(72, maxReferenceLength * 7 + 18))
  const referenceInnerWidth = referenceWidth - 10

  return (
    <div className="training-scroll">
      <table
        className="training-table"
        aria-label={`Таблица тренировки «${workout.title || 'Тренировка'}», неделя ${weekIndex + 1}`}
      >
        <colgroup>
          <col />
          <col className="training-table__col-sets" />
          <col style={{ width: `${referenceWidth}px` }} />
          <col span={maxSets} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} scope="col" className="training-table__col-name">
              Упражнение
            </th>
            <th rowSpan={2} scope="col" className="training-table__col-sets">
              Подходы
            </th>
            <th
              rowSpan={2}
              scope="col"
              className="training-table__col-reference"
              style={{ width: `${referenceWidth}px`, minWidth: `${referenceWidth}px` }}
            >
              <span
                className="training-table__reference-label"
                style={{ width: `${referenceInnerWidth}px` }}
              >
                Ориентир
              </span>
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
            const singleRow = exercise.kind === 'OFP'
            const rowSpan = singleRow ? 1 : 2
            const cardio = exercise.kind === 'CARDIO'
            const weightLabel = cardio ? 'Минуты' : 'Вес'
            const weightPlaceholder = cardio ? 'мин' : 'кг'
            const repsLabel = cardio ? 'Километры' : 'Повторы'
            const repsPlaceholder = cardio ? 'км' : 'повт'
            return (
              <Fragment key={exercise.id}>
                <tr>
                  <td rowSpan={rowSpan} className="training-table__exercise-cell">
                    {onNameTap && onNameLongPress ? (
                      <ExerciseNameButton
                        number={number}
                        name={exercise.name}
                        onTap={() => onNameTap(exercise.id)}
                        onLongPress={() => onNameLongPress(exercise.id)}
                      />
                    ) : (
                      <span className="training__exercise-name training__exercise-name--static">
                        {exercise.name || 'Название упражнения'}
                      </span>
                    )}
                  </td>
                  <td rowSpan={rowSpan} className="training-table__sets-cell">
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
                  <td
                    rowSpan={rowSpan}
                    className="training-table__reference-cell"
                    style={{ width: `${referenceWidth}px`, minWidth: `${referenceWidth}px` }}
                  >
                    <div className="training-reference-cell" style={{ width: `${referenceInnerWidth}px` }}>
                      {editable ? (
                        <AutoTextarea
                          label={`Ориентир упражнения ${number}`}
                          value={exercise.reference}
                          onChange={(value) => onSetReference!(exercise.id, value)}
                        />
                      ) : (
                        <span className="training__static-value training__static-value--wrap">
                          {exercise.reference || '—'}
                        </span>
                      )}
                    </div>
                  </td>
                  {singleRow
                    ? setIndexes.map((setIndex) => {
                        const active = setIndex < exercise.sets
                        if (!active) return <td key={setIndex} className="training__set-cell is-unused" />
                        const mark = trainingWeekMark(exercise, weekIndex, setIndex)
                        return (
                          <td key={setIndex} className="training__set-cell is-active">
                            <button
                              type="button"
                              className={mark === '✓' ? 'training__mark is-done' : mark === '✗' ? 'training__mark is-failed' : 'training__mark'}
                              aria-label={`Отметка, упражнение ${number}, подход ${setIndex + 1}`}
                              onClick={() => onSetMark(exercise.id, setIndex, nextTrainingMark(mark))}
                            >
                              {mark || '—'}
                            </button>
                          </td>
                        )
                      })
                    : setIndexes.map((setIndex) => {
                        const active = setIndex < exercise.sets
                        return active ? (
                          <td key={setIndex} className="training__set-cell is-active">
                            <input
                              className="training__input training__input--cell"
                              inputMode="decimal"
                              aria-label={`${weightLabel}, упражнение ${number}, подход ${setIndex + 1}`}
                              placeholder={weightPlaceholder}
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
                {!singleRow && (
                  <tr>
                    {setIndexes.map((setIndex) => {
                      const active = setIndex < exercise.sets
                      return active ? (
                        <td key={setIndex} className="training__set-cell is-active">
                          <input
                            className="training__input training__input--cell"
                            inputMode="numeric"
                            aria-label={`${repsLabel}, упражнение ${number}, подход ${setIndex + 1}`}
                            placeholder={repsPlaceholder}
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
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function AutoTextarea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight + 4}px`
  }, [value])

  return (
    <textarea
      ref={ref}
      className="training__input training__textarea"
      aria-label={label}
      placeholder="Коммент"
      rows={1}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function ExerciseNameButton({
  number,
  name,
  onTap,
  onLongPress,
}: {
  number: number
  name: string
  onTap: () => void
  onLongPress: () => void
}) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const longPressed = useRef(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const clear = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    start.current = null
  }

  const pointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    longPressed.current = false
    start.current = { x: event.clientX, y: event.clientY }
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      longPressed.current = true
      navigator.vibrate?.(15)
      onLongPress()
    }, 450)
  }

  return (
    <button
      type="button"
      className="training__exercise-name"
      aria-label={`Упражнение ${number}: ${name || 'без названия'}`}
      title="Короткое нажатие — изменить текст, долгое — тип или удалить"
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
        longPressed.current = true
        onLongPress()
      }}
      onClick={() => {
        if (longPressed.current) {
          longPressed.current = false
          return
        }
        onTap()
      }}
    >
      {name || 'Название упражнения'}
    </button>
  )
}

function ExerciseMenu({
  exercise,
  number,
  initialMode,
  onClose,
  onRename,
  onChangeKind,
  onDelete,
}: {
  exercise: TrainingExercise
  number: number
  initialMode: 'actions' | 'rename'
  onClose: () => void
  onRename: (name: string) => void
  onChangeKind: (kind: TrainingExerciseKind) => void
  onDelete: () => void
}) {
  const [mode, setMode] = useState<'actions' | 'type' | 'rename'>(initialMode)
  const [text, setText] = useState(exercise.name)
  const [kind, setKind] = useState<TrainingExerciseKind>(exercise.kind)

  return (
    <Sheet
      open
      title={
        mode === 'actions' ? exercise.name || `Упражнение ${number}` : mode === 'type' ? 'Изменить упражнение' : 'Изменить текст'
      }
      onClose={onClose}
      footer={
        mode === 'type' ? (
          <>
            <button type="button" className="button" onClick={() => setMode('actions')}>
              Назад
            </button>
            <button type="button" className="button button--primary" onClick={() => onChangeKind(kind)}>
              Сохранить
            </button>
          </>
        ) : mode === 'rename' ? (
          <>
            <button type="button" className="button" onClick={onClose}>
              Отмена
            </button>
            <button type="button" className="button button--primary" onClick={() => onRename(text.trim())}>
              Сохранить
            </button>
          </>
        ) : undefined
      }
    >
      {mode === 'actions' && (
        <>
          <button type="button" className="button button--wide" onClick={() => setMode('type')}>
            Изменить
          </button>
          <button type="button" className="button button--danger button--wide" onClick={onDelete}>
            Удалить
          </button>
        </>
      )}
      {mode === 'type' && (
        <div className="field">
          <span className="field__label">Тип упражнения</span>
          <Segmented
            label="Тип упражнения"
            options={TRAINING_EXERCISE_KINDS.map((item) => [item, TRAINING_KIND_LABEL[item]] as const)}
            value={kind}
            onChange={setKind}
          />
        </div>
      )}
      {mode === 'rename' && (
        <Field label="Название упражнения">
          <input className="input" autoFocus value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
      )}
    </Sheet>
  )
}
