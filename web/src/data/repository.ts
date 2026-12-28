import {
  CompletionEngine,
  RecurrenceEngine,
  RolloverEngine,
  TaskBatch,
  TaskTree,
  TemplateEngine,
  TrackingEngine,
  dateOf,
  isActive,
  moveTask,
  systemTimeZone,
  type CompletionOutcome,
  type DayMood,
  type LocalDate,
  type PlannerSettings,
  type ScheduleRule,
  type Task,
  type TimeEntry,
  type TimeZone,
  type TrainingWorkout,
} from '../domain'
import { newId } from './ids'
import { EMPTY_DATA, type PlannerData } from './plannerData'
import { deserialize, serialize } from './serialization'
import type { PlannerStore } from './store'

type Listener = () => void

/**
 * Single owner of the planner state. Mutations update memory synchronously (the UI re-renders at
 * once) and queue a save of that exact snapshot, so writes reach storage in order.
 */
export class PlannerRepository {
  private current: PlannerData = EMPTY_DATA
  private readonly listeners = new Set<Listener>()
  private saving: Promise<void> = Promise.resolve()

  constructor(
    private readonly store: PlannerStore,
    private readonly clock: () => number = () => Date.now(),
    private readonly timeZone: TimeZone = systemTimeZone(),
    private readonly idFactory: () => string = newId,
    private readonly onSaveError: (error: unknown) => void = (error) => console.error(error),
  ) {}

  get data(): PlannerData {
    return this.current
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): PlannerData => this.current

  async load(): Promise<void> {
    this.current = await this.store.load()
    this.emit()
  }

  /** Resolves once every queued save has reached storage. */
  flush(): Promise<void> {
    return this.saving
  }

  today(): LocalDate {
    return dateOf(this.clock(), this.timeZone)
  }

  addTask(task: Task): void {
    this.persist({ ...this.current, tasks: [...this.current.tasks, task] })
  }

  updateTask(task: Task): void {
    this.persist({
      ...this.current,
      tasks: this.current.tasks.map((t) => (t.id === task.id ? task : t)),
    })
  }

  deleteTask(taskId: string): void {
    const tree = new TaskTree(this.current.tasks)
    const ids = new Set([taskId, ...tree.descendants(taskId).map((t) => t.id)])
    this.persist({
      ...this.current,
      tasks: this.current.tasks.filter((t) => !ids.has(t.id)),
      sessions: this.current.sessions.filter((s) => !ids.has(s.taskId)),
      entries: this.current.entries.filter((e) => !ids.has(e.taskId)),
    })
  }

  moveTask(taskId: string, startMinute: number): void {
    this.persist({ ...this.current, tasks: moveTask(this.current.tasks, taskId, startMinute) })
  }

  startTracking(taskId: string): void {
    const sessions = TrackingEngine.start({
      sessions: this.current.sessions,
      taskId,
      nowMillis: this.clock(),
      id: this.idFactory(),
    })
    if (sessions.length !== this.current.sessions.length) this.persist({ ...this.current, sessions })
  }

  stopTracking(sessionId: string): void {
    const result = TrackingEngine.stop({
      sessions: this.current.sessions,
      sessionId,
      nowMillis: this.clock(),
      timeZone: this.timeZone,
      entryId: this.idFactory(),
    })
    const wasActive = this.current.sessions.some((s) => s.id === sessionId && isActive(s))
    if (!wasActive) return
    this.persist({
      ...this.current,
      sessions: result.sessions,
      entries: result.entry ? [...this.current.entries, result.entry] : this.current.entries,
    })
  }

  completeTask(taskId: string, manualMinutes: number | null): CompletionOutcome {
    const current = this.current
    const now = this.clock()
    const running = current.sessions.filter((s) => s.taskId === taskId && isActive(s))
    // Time from a running session counts as tracked time, so completing it does not ask for minutes.
    const runningEntries = running.flatMap((session): TimeEntry[] => {
      const minutes = TrackingEngine.elapsedMinutes(session, now)
      if (minutes <= 0) return []
      return [
        {
          id: this.idFactory(),
          taskId,
          minutes,
          date: TrackingEngine.dateOf(session.startedAtMillis, this.timeZone),
          source: 'TRACKING',
        },
      ]
    })

    const outcome = CompletionEngine.complete({
      taskId,
      tasks: current.tasks,
      entries: [...current.entries, ...runningEntries],
      manualMinutes,
      today: this.today(),
      entryId: this.idFactory(),
    })
    if (outcome.type === 'Completed') {
      this.persist({
        ...current,
        tasks: outcome.tasks,
        entries: outcome.entries,
        sessions: current.sessions.map((s) =>
          s.taskId === taskId && isActive(s)
            ? { ...s, endedAtMillis: Math.max(now, s.startedAtMillis) }
            : s,
        ),
      })
    }
    return outcome
  }

  markNotDone(taskId: string): void {
    let sessions = this.current.sessions
    let entries = this.current.entries
    for (const session of this.current.sessions.filter((s) => s.taskId === taskId && isActive(s))) {
      const stopped = TrackingEngine.stop({
        sessions,
        sessionId: session.id,
        nowMillis: this.clock(),
        timeZone: this.timeZone,
        entryId: this.idFactory(),
      })
      sessions = stopped.sessions
      if (stopped.entry) entries = [...entries, stopped.entry]
    }
    this.persist({
      ...this.current,
      tasks: CompletionEngine.markNotDone(taskId, this.current.tasks),
      sessions,
      entries,
    })
  }

  setTaskCompleted(taskId: string, completed: boolean): void {
    const ids = new Set([taskId, ...new TaskTree(this.current.tasks).descendants(taskId).map((task) => task.id)])
    this.persist({
      ...this.current,
      tasks: this.current.tasks.map((task) =>
        ids.has(task.id) ? { ...task, completed, notDone: false } : task,
      ),
    })
  }

  rollOverTo(today: LocalDate): void {
    const result = RolloverEngine.rollOverTo(this.current.tasks, today)
    if (result.movedTaskIds.size > 0) this.persist({ ...this.current, tasks: result.tasks })
  }

  moveTasksToDate(taskIds: readonly string[], date: LocalDate): void {
    const ids = new Set(taskIds)
    if (ids.size === 0) return
    this.persist({ ...this.current, tasks: TaskBatch.moveToDate(this.current.tasks, ids, date) })
  }

  mergeTasks(taskIds: readonly string[]): string | null {
    const result = TaskBatch.merge(this.current.tasks, new Set(taskIds), this.idFactory(), this.clock())
    if (!result) return null
    this.persist({ ...this.current, tasks: result.tasks })
    return result.parentId
  }

  addSchedule(rule: ScheduleRule): void {
    this.persist({ ...this.current, schedules: [...this.current.schedules, rule] })
  }

  updateSchedule(rule: ScheduleRule): void {
    this.persist({
      ...this.current,
      schedules: this.current.schedules.map((s) => (s.id === rule.id ? rule : s)),
    })
  }

  deleteSchedule(scheduleId: string): void {
    this.persist({
      ...this.current,
      schedules: this.current.schedules.filter((s) => s.id !== scheduleId),
    })
  }

  /** Creates missing recurring copies for viewed dates; returns how many tasks were added. */
  generateSchedulesForRange(from: LocalDate, to: LocalDate, today: LocalDate = this.today()): number {
    const start = from < today ? today : from
    if (start > to) return 0
    const result = RecurrenceEngine.generate({
      schedules: this.current.schedules,
      from: start,
      to,
      idFactory: this.idFactory,
      nowMillis: this.clock(),
    })
    if (result.tasks.length === 0) return 0
    this.persist({
      ...this.current,
      tasks: [...this.current.tasks, ...result.tasks],
      schedules: result.schedules,
    })
    return result.tasks.length
  }

  generateSchedules(today: LocalDate): number {
    return this.generateSchedulesForRange(today, today, today)
  }

  setDiaryEntry(
    date: LocalDate,
    entry: { expenditure: number | null; intake: number | null; comment: string },
  ): void {
    const others = this.current.diaryEntries.filter((item) => item.date !== date)
    const empty = entry.expenditure === null && entry.intake === null && entry.comment.trim() === ''
    const diaryEntries = empty
      ? others
      : [...others, { date, ...entry }].sort((a, b) => a.date.localeCompare(b.date))
    this.persist({ ...this.current, diaryEntries })
  }

  setDayMood(date: LocalDate, mood: DayMood | null): void {
    const others = this.current.dayMoods.filter((item) => item.date !== date)
    const dayMoods = mood === null ? others : [...others, { date, mood }].sort((a, b) => a.date.localeCompare(b.date))
    this.persist({ ...this.current, dayMoods })
  }

  saveWorkout(workout: TrainingWorkout): void {
    const exists = this.current.workouts.some((item) => item.id === workout.id)
    const workouts = exists
      ? this.current.workouts.map((item) => (item.id === workout.id ? workout : item))
      : [...this.current.workouts, workout]
    this.persist({ ...this.current, workouts })
  }

  deleteWorkout(workoutId: string): void {
    this.persist({
      ...this.current,
      workouts: this.current.workouts.filter((item) => item.id !== workoutId),
    })
  }

  applyTemplate(templateId: string, date: LocalDate): void {
    const template = this.current.templates.find((t) => t.id === templateId)
    if (!template) return
    const tasks = TemplateEngine.apply({
      template,
      date,
      createdAt: this.clock,
      idFactory: this.idFactory,
    })
    this.persist({ ...this.current, tasks: [...this.current.tasks, ...tasks] })
  }

  saveTemplateFromTask(taskId: string, name: string): void {
    const template = TemplateEngine.fromTask({
      templateId: this.idFactory(),
      name,
      rootTaskId: taskId,
      tasks: this.current.tasks,
    })
    if (template) this.persist({ ...this.current, templates: [...this.current.templates, template] })
  }

  deleteTemplate(templateId: string): void {
    this.persist({
      ...this.current,
      templates: this.current.templates.filter((t) => t.id !== templateId),
    })
  }

  updateSettings(settings: PlannerSettings): void {
    this.persist({ ...this.current, settings })
  }

  setDayOverride(date: LocalDate, wakeMinute: number | null, sleepMinute: number | null): void {
    const others = this.current.dayOverrides.filter((o) => o.date !== date)
    const dayOverrides =
      wakeMinute === null && sleepMinute === null ? others : [...others, { date, wakeMinute, sleepMinute }]
    this.persist({ ...this.current, dayOverrides })
  }

  clearDayOverride(date: LocalDate): void {
    this.persist({
      ...this.current,
      dayOverrides: this.current.dayOverrides.filter((o) => o.date !== date),
    })
  }

  exportText(): string {
    return serialize(this.current)
  }

  /** Replaces everything with the file's contents. Throws InvalidDataError for a foreign file. */
  importText(text: string): void {
    this.persist(deserialize(text))
  }

  private persist(updated: PlannerData): void {
    this.current = updated
    this.emit()
    this.saving = this.saving
      .then(() => this.store.save(updated))
      .catch((error: unknown) => this.onSaveError(error))
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener())
  }
}
