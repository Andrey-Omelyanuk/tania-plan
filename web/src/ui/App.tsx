import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { MINUTES_PER_DAY, Periods, dateOf, makeTask, minuteOfDayAt, type Horizon, type LocalDate, type PeriodType, type TrainingWorkout } from '../domain'
import { InvalidDataError } from '../data/serialization'
import { newId } from '../data/ids'
import { Sheet, Toast } from './components'
import { ConfirmDialog } from './dialogs/ConfirmDialog'
import { ManualTimeDialog, TemplateNameDialog } from './dialogs/SmallDialogs'
import { TaskDetailSheet } from './dialogs/TaskDetailSheet'
import { DayIcon, ModeIcon, OverviewIcon, PeriodsIcon, SettingsIcon, TemplatesIcon } from './icons'
import { timeZone, useNow, usePlannerData, useRepository } from './PlannerContext'
import { DashboardScreen } from './screens/DashboardScreen'
import { DayScreen } from './screens/DayScreen'
import { PeriodsScreen } from './screens/PeriodsScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { StatsScreen } from './screens/StatsScreen'
import { TemplatesScreen } from './screens/TemplatesScreen'

type Tab = 'DAY' | 'OVERVIEW' | 'PERIODS' | 'PROGRESS' | 'TEMPLATES' | 'SETTINGS'

const TABS: ReadonlyArray<readonly [Tab, string, ComponentType<{ size?: number }>]> = [
  ['DAY', 'День', DayIcon],
  ['OVERVIEW', 'Обзор', OverviewIcon],
  ['PERIODS', 'Периоды', PeriodsIcon],
  ['PROGRESS', 'Прогресс', ModeIcon],
]

export function App() {
  const repository = useRepository()
  const data = usePlannerData()
  const now = useNow()
  const today = dateOf(now, timeZone)

  const [tab, setTab] = useState<Tab>('DAY')
  const [menuOpen, setMenuOpen] = useState(false)
  const [date, setDate] = useState<LocalDate>(today)
  const [periodHorizon, setPeriodHorizon] = useState<Horizon>('WEEK')
  const [statsPeriod, setStatsPeriod] = useState<PeriodType>('WEEK')
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null)
  const [manualTaskIds, setManualTaskIds] = useState<string[]>([])
  const [templateTaskId, setTemplateTaskId] = useState<string | null>(null)
  const [templateToDelete, setTemplateToDelete] = useState<string | null>(null)
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null)
  const [scheduleToDelete, setScheduleToDelete] = useState<string | null>(null)
  const [pendingImport, setPendingImport] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  // Unfinished tasks move forward as soon as a new day starts, even if the app stayed open overnight.
  useEffect(() => {
    repository.rollOverTo(today)
    repository.generateSchedules(today)
    repository.ensureWorkoutStartDates(today)
  }, [repository, today])

  // Recurring tasks also appear when browsing future days and periods.
  useEffect(() => {
    if (tab === 'DAY') {
      repository.generateSchedulesForRange(date, date, today)
    } else if (tab === 'PERIODS') {
      const range = Periods.range(periodHorizon, date)
      repository.generateSchedulesForRange(range.start, range.endInclusive, today)
    }
  }, [repository, tab, date, periodHorizon, today])

  useTheme(data.settings.themeMode)

  const finishCompleted = (count: number) => {
    if (count <= 0) return
    notify(count === 1 ? 'Задача выполнена' : `Выполнено задач: ${count}`)
  }

  const completeTasks = (taskIds: string[]): boolean => {
    const manual: string[] = []
    let completed = 0
    for (const taskId of taskIds) {
      const current = data.tasks.find((task) => task.id === taskId)
      if (!current || current.completed) continue
      const outcome = repository.completeTask(taskId, null)
      if (outcome.type === 'NeedsManualTime') manual.push(taskId)
      else if (outcome.type === 'Rejected') notify(outcome.reason)
      else completed += 1
    }
    if (manual.length > 0) {
      setManualTaskIds(manual)
      finishCompleted(completed)
      return false
    }
    finishCompleted(completed)
    return true
  }

  const moveTasks = (taskIds: string[], target: LocalDate) => {
    repository.moveTasksToDate(taskIds, target)
    notify(taskIds.length === 1 ? 'Задача перенесена' : `Задачи перенесены: ${taskIds.length}`)
  }

  const mergeTasks = (taskIds: string[]) => {
    if (repository.mergeTasks(taskIds)) notify('Задачи объединены')
  }

  const markNotDone = (taskId: string) => {
    repository.markNotDone(taskId)
    notify('Отмечено как не выполнена')
  }

  const removeTask = (taskId: string) => {
    repository.deleteTask(taskId)
    setDetailTaskId((id) => (id === taskId ? null : id))
    notify('Задача удалена')
  }

  const suggestedStart = () => {
    if (date !== today) return 9 * 60
    return Math.min(Math.ceil((minuteOfDayAt(now, timeZone) + 1) / 60) * 60, 23 * 60)
  }

  const addQuickTask = (title: string, horizon: Horizon, targetDate: LocalDate = date) => {
    repository.addTask(
      makeTask({
        id: newId(),
        title,
        horizon,
        dueDate: targetDate,
        createdAtMillis: Date.now(),
      }),
    )
  }

  const startWorkoutTraining = (workout: TrainingWorkout) => {
    const nowMinute = minuteOfDayAt(now, timeZone)
    const startMinute = Math.min(Math.floor(nowMinute / 5) * 5, MINUTES_PER_DAY - 60)
    const task = makeTask({
      id: newId(),
      title: workout.title || 'Тренировка',
      horizon: 'DAY',
      dueDate: today,
      scheduledDate: today,
      startMinute,
      durationMinutes: 60,
      createdAtMillis: Date.now(),
    })
    repository.addTask(task)
    repository.startTracking(task.id)
    notify('Тренировка добавлена в план, трекинг запущен')
  }

  const exportData = () => {
    const blob = new Blob([repository.exportText()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `planner-${today}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const detailTask = detailTaskId ? data.tasks.find((t) => t.id === detailTaskId) ?? null : null
  const manualTask = manualTaskIds[0] ? data.tasks.find((t) => t.id === manualTaskIds[0]) ?? null : null
  const templateTask = templateTaskId ? data.tasks.find((t) => t.id === templateTaskId) ?? null : null

  return (
    <div className="app">
      <header className="appbar">
        <span className="appbar__brand">Планировщик</span>
        <button
          type="button"
          className="button button--small appbar__menu"
          aria-label="Меню"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          Меню
        </button>
      </header>
      <main className="app__content">
        {tab === 'DAY' && (
          <DayScreen
            date={date}
            data={data}
            now={now}
            onDateChange={setDate}
            onDayViewChange={(dayView) => repository.updateSettings({ ...data.settings, dayView })}
            onAddTask={(title) => addQuickTask(title, 'DAY')}
            onTaskClick={setDetailTaskId}
            onCompleteTask={(id) => completeTasks([id])}
            onMarkNotDone={markNotDone}
            onDeleteTask={setTaskToDelete}
            onCompleteTasks={completeTasks}
            onMoveTasks={moveTasks}
            onMergeTasks={mergeTasks}
            onStartTracking={(id) => repository.startTracking(id)}
            onStopTracking={(id) => repository.stopTracking(id)}
            onMoveTask={(id, start) => repository.moveTask(id, start)}
          />
        )}
        {tab === 'OVERVIEW' && <DashboardScreen onOpenDay={() => setTab('DAY')} />}
        {tab === 'PERIODS' && (
          <PeriodsScreen
            date={date}
            today={today}
            data={data}
            horizon={periodHorizon}
            onHorizonChange={setPeriodHorizon}
            onAddTask={(title, targetDate) =>
              addQuickTask(title, targetDate ? 'DAY' : periodHorizon, targetDate ?? date)
            }
            onOpenDay={(targetDate) => {
              setDate(targetDate)
              setTab('DAY')
            }}
            onDateChange={setDate}
            onTaskClick={setDetailTaskId}
            onCompleteTask={(id) => completeTasks([id])}
            onMarkNotDone={markNotDone}
            onDeleteTask={setTaskToDelete}
            onCompleteTasks={completeTasks}
            onMoveTasks={moveTasks}
            onMergeTasks={mergeTasks}
            onSetDayMood={(moodDate, mood) => repository.setDayMood(moodDate, mood)}
          />
        )}
        {tab === 'TEMPLATES' && (
          <TemplatesScreen
            date={date}
            today={today}
            data={data}
            onDateChange={setDate}
            onApply={(id) => {
              repository.applyTemplate(id, date)
              notify('Шаблон применён')
            }}
            onDelete={setTemplateToDelete}
            onAddSchedule={(rule) => {
              repository.addSchedule(rule)
              repository.generateSchedules(today)
              notify('Расписание добавлено')
            }}
            onUpdateSchedule={(rule) => {
              const previous = data.schedules.find((item) => item.id === rule.id)
              const toggled = previous !== undefined && previous.enabled !== rule.enabled
              repository.updateSchedule(rule)
              repository.generateSchedules(today)
              notify(
                toggled
                  ? rule.enabled
                    ? 'Расписание включено'
                    : 'Расписание выключено'
                  : 'Расписание сохранено',
              )
            }}
            onDeleteSchedule={setScheduleToDelete}
            onOpenDay={() => setTab('DAY')}
          />
        )}
        {tab === 'PROGRESS' && (
          <StatsScreen
            date={date}
            today={today}
            data={data}
            period={statsPeriod}
            onPeriodChange={setStatsPeriod}
            onDateChange={setDate}
            onDiaryEntryChange={(entryDate, entry) => repository.setDiaryEntry(entryDate, entry)}
            onSaveWorkout={(workout) => repository.saveWorkout(workout)}
            onDeleteWorkout={(workoutId) => repository.deleteWorkout(workoutId)}
            onStartWorkoutTraining={startWorkoutTraining}
          />
        )}
        {tab === 'SETTINGS' && (
          <SettingsScreen
            date={date}
            today={today}
            data={data}
            onDateChange={setDate}
            onSettingsChange={(s) => repository.updateSettings(s)}
            onSetDayOverride={(d, wake, sleep) => {
              repository.setDayOverride(d, wake, sleep)
              notify('Сохранено для этого дня')
            }}
            onClearDayOverride={(d) => repository.clearDayOverride(d)}
            onExport={exportData}
            onImport={(file) => {
              void file.text().then(setPendingImport)
            }}
          />
        )}
      </main>

      <nav className="tabbar" aria-label="Разделы">
        {TABS.map(([value, label, Icon]) => (
          <button
            key={value}
            className={tab === value ? 'tabbar__item is-active' : 'tabbar__item'}
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => setTab(value)}
          >
            <span className="tabbar__icon">
              <Icon size={22} />
            </span>
            <span className="tabbar__label">{label}</span>
          </button>
        ))}
      </nav>

      {menuOpen && (
        <Sheet open title="Меню" onClose={() => setMenuOpen(false)}>
          <div className="menu-list">
            <button
              type="button"
              className={tab === 'TEMPLATES' ? 'menu-item is-active' : 'menu-item'}
              onClick={() => {
                setTab('TEMPLATES')
                setMenuOpen(false)
              }}
            >
              <TemplatesIcon size={20} />
              <span>Шаблоны</span>
            </button>
            <button
              type="button"
              className={tab === 'SETTINGS' ? 'menu-item is-active' : 'menu-item'}
              onClick={() => {
                setTab('SETTINGS')
                setMenuOpen(false)
              }}
            >
              <SettingsIcon size={20} />
              <span>Настройки</span>
            </button>
          </div>
        </Sheet>
      )}

      {detailTask && (
        <TaskDetailSheet
          key={detailTask.id}
          task={detailTask}
          data={data}
          now={now}
          defaultDate={date}
          suggestedStart={suggestedStart()}
          onClose={() => setDetailTaskId(null)}
          onStartTracking={() => repository.startTracking(detailTask.id)}
          onStopTracking={(id) => repository.stopTracking(id)}
          onComplete={() => {
            if (completeTasks([detailTask.id])) setDetailTaskId(null)
          }}
          onMarkNotDone={() => {
            markNotDone(detailTask.id)
            setDetailTaskId(null)
          }}
          onAddSubtask={(title) => {
            repository.addTask(
              makeTask({
                id: newId(),
                parentId: detailTask.id,
                title,
                horizon: detailTask.horizon,
                dueDate: detailTask.dueDate,
                createdAtMillis: Date.now(),
              }),
            )
          }}
          onToggleSubtask={(subtaskId, completed) => repository.setTaskCompleted(subtaskId, completed)}
          onSave={(task) => {
            repository.updateTask(task)
            setDetailTaskId(null)
            notify('Задача сохранена')
          }}
          onSaveTemplate={() => setTemplateTaskId(detailTask.id)}
          onDelete={() => removeTask(detailTask.id)}
        />
      )}

      {manualTask && (
        <ManualTimeDialog
          taskTitle={manualTask.title}
          onClose={() => setManualTaskIds([])}
          onConfirm={(minutes) => {
            const outcome = repository.completeTask(manualTask.id, minutes)
            if (outcome.type === 'Completed') {
              const rest = manualTaskIds.slice(1)
              setManualTaskIds(rest)
              setDetailTaskId((id) => (id === manualTask.id ? null : id))
              if (rest.length === 0) notify('Задача выполнена')
            } else if (outcome.type === 'Rejected') {
              notify(outcome.reason)
            }
          }}
        />
      )}

      {templateTask && (
        <TemplateNameDialog
          defaultName={templateTask.title}
          onClose={() => setTemplateTaskId(null)}
          onSave={(name) => {
            repository.saveTemplateFromTask(templateTask.id, name)
            setTemplateTaskId(null)
            notify('Шаблон сохранён')
          }}
        />
      )}

      <ConfirmDialog
        open={taskToDelete !== null}
        title="Удалить задачу?"
        text="Задача и все её подзадачи будут удалены вместе с отработанным временем."
        confirmText="Удалить"
        danger
        onCancel={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) removeTask(taskToDelete)
          setTaskToDelete(null)
        }}
      />

      <ConfirmDialog
        open={scheduleToDelete !== null}
        title="Удалить расписание?"
        text="Уже созданные задачи останутся, новые перестанут появляться."
        confirmText="Удалить"
        danger
        onCancel={() => setScheduleToDelete(null)}
        onConfirm={() => {
          if (scheduleToDelete) repository.deleteSchedule(scheduleToDelete)
          setScheduleToDelete(null)
          notify('Расписание удалено')
        }}
      />

      <ConfirmDialog
        open={templateToDelete !== null}
        title="Удалить шаблон?"
        text="Задачи, уже созданные из шаблона, останутся."
        confirmText="Удалить"
        danger
        onCancel={() => setTemplateToDelete(null)}
        onConfirm={() => {
          if (templateToDelete) repository.deleteTemplate(templateToDelete)
          setTemplateToDelete(null)
        }}
      />

      <ConfirmDialog
        open={pendingImport !== null}
        title="Заменить данные?"
        text="Все задачи, трекинг, шаблоны и настройки на этом устройстве заменятся содержимым файла."
        confirmText="Заменить"
        danger
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          const text = pendingImport
          setPendingImport(null)
          if (text === null) return
          try {
            repository.importText(text)
            notify('Данные загружены')
          } catch (error) {
            notify(error instanceof InvalidDataError ? error.message : 'Не удалось загрузить файл')
          }
        }}
      />

      <Toast message={toast} />
    </div>
  )
}

function useTheme(mode: 'SYSTEM' | 'LIGHT' | 'DARK') {
  useEffect(() => {
    const root = document.documentElement
    if (mode === 'SYSTEM') delete root.dataset.theme
    else root.dataset.theme = mode === 'DARK' ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]')
    const background = getComputedStyle(root).getPropertyValue('--bg').trim()
    if (meta && background) meta.setAttribute('content', background)
  }, [mode])
}
