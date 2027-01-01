import {
  CompletionEngine,
  FamilyEngine,
  MINUTES_PER_DAY,
  RecurrenceEngine,
  RolloverEngine,
  TaskBatch,
  TaskTree,
  TemplateEngine,
  TrackingEngine,
  TrainingEngine,
  completeHealthEvent as finishHealthEvent,
  completePetVaccination as finishPetVaccination,
  dateOf,
  isActive,
  isScheduled,
  makeTask,
  moveTask,
  systemTimeZone,
  toLocalDateTime,
  type BlogGoal,
  type BlogPost,
  type BudgetItem,
  type Chore,
  type CompletionOutcome,
  type DayMood,
  type FamilyEvent,
  type HealthEvent,
  type LocalDate,
  type PetVaccination,
  type PlannerSettings,
  type RelationshipCheckin,
  type ScheduleRule,
  type ShoppingItem,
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
    // Even a very short tracked session gets at least one minute, so the result stays visible.
    const runningEntries = running.flatMap((session): TimeEntry[] => {
      const elapsedMs = Math.max(now - session.startedAtMillis, 0)
      const minutes = Math.max(1, Math.ceil(elapsedMs / 60_000))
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
      const task = current.tasks.find((item) => item.id === taskId)
      let tasks = outcome.tasks
      // A tracked task without a time slot is placed on the day grid at the interval when it
      // actually happened, so after completion it remains visible in the schedule.
      if (task && !isScheduled(task)) {
        const sessions = current.sessions
          .filter((session) => session.taskId === taskId)
          .sort((a, b) => b.startedAtMillis - a.startedAtMillis)
        const anchor = running[0] ?? sessions[0]
        const trackedMinutes = outcome.entries
          .filter((entry) => entry.taskId === taskId && entry.source === 'TRACKING')
          .reduce((sum, entry) => sum + entry.minutes, 0)
        if (anchor && trackedMinutes > 0) {
          const started = toLocalDateTime(anchor.startedAtMillis, this.timeZone)
          const startMinute = Math.min(started.hour * 60 + started.minute, MINUTES_PER_DAY - 1)
          const durationMinutes = Math.min(trackedMinutes, MINUTES_PER_DAY - startMinute)
          tasks = outcome.tasks.map((item) =>
            item.id === taskId
              ? { ...item, scheduledDate: started.date, startMinute, durationMinutes }
              : item,
          )
        }
      }
      this.persist({
        ...current,
        tasks,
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
    if (!completed) {
      this.reopenTask(taskId)
      return
    }
    const ids = new Set([taskId, ...new TaskTree(this.current.tasks).descendants(taskId).map((task) => task.id)])
    this.persist({
      ...this.current,
      tasks: this.current.tasks.map((task) =>
        ids.has(task.id) ? { ...task, completed: true, notDone: false } : task,
      ),
    })
  }

  reopenTask(taskId: string): void {
    const result = CompletionEngine.reopen({
      taskId,
      tasks: this.current.tasks,
      entries: this.current.entries,
    })
    this.persist({ ...this.current, tasks: result.tasks, entries: result.entries })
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

  /** Re-anchor old files once: the latest filled week belongs to the current calendar week. */
  ensureWorkoutStartDates(today: LocalDate = this.today()): void {
    let changed = false
    const workouts = this.current.workouts.map((workout) => {
      if (workout.startDateVersion === 2 && workout.startDate) return workout
      if (!TrainingEngine.hasAnyData(workout)) return workout
      changed = true
      return {
        ...workout,
        startDate: TrainingEngine.inferStartDate(workout, today),
        startDateVersion: 2,
      }
    })
    if (changed) this.persist({ ...this.current, workouts })
  }

  saveWorkout(workout: TrainingWorkout): void {
    const normalized =
      workout.startDateVersion === 2 && workout.startDate
        ? workout
        : TrainingEngine.hasAnyData(workout)
          ? {
              ...workout,
              startDate: TrainingEngine.inferStartDate(workout, this.today()),
              startDateVersion: 2,
            }
          : workout
    const exists = this.current.workouts.some((item) => item.id === normalized.id)
    const workouts = exists
      ? this.current.workouts.map((item) => (item.id === normalized.id ? normalized : item))
      : [...this.current.workouts, normalized]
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

  saveBlogPost(post: BlogPost): void {
    const exists = this.current.blogPosts.some((item) => item.id === post.id)
    const blogPosts = exists
      ? this.current.blogPosts.map((item) => (item.id === post.id ? post : item))
      : [...this.current.blogPosts, post]
    this.persist({ ...this.current, blogPosts })
  }

  deleteBlogPost(postId: string): void {
    this.persist({
      ...this.current,
      blogPosts: this.current.blogPosts.filter((item) => item.id !== postId),
    })
  }

  addBlogChecklistItem(postId: string, title: string): void {
    const trimmed = title.trim()
    if (!trimmed) return
    const post = this.current.blogPosts.find((item) => item.id === postId)
    if (!post) return
    const checklist = [...(post.checklist ?? []), { id: this.idFactory(), title: trimmed, done: false }]
    this.persist({
      ...this.current,
      blogPosts: this.current.blogPosts.map((item) =>
        item.id === postId ? { ...item, checklist } : item,
      ),
    })
  }

  toggleBlogChecklistItem(postId: string, itemId: string): void {
    const post = this.current.blogPosts.find((item) => item.id === postId)
    const item = post?.checklist?.find((entry) => entry.id === itemId)
    if (!post || !item) return
    if (!item.done) {
      // A checked checklist item becomes a completed day task; unchecked items stay in the blog only.
      const taskId = this.idFactory()
      const task = makeTask({
        id: taskId,
        title: item.title,
        horizon: 'DAY',
        dueDate: this.today(),
        completed: true,
        createdAtMillis: this.clock(),
      })
      const checklist = post.checklist.map((entry) =>
        entry.id === itemId ? { ...entry, done: true, taskId } : entry,
      )
      this.persist({
        ...this.current,
        tasks: [...this.current.tasks, task],
        blogPosts: this.current.blogPosts.map((entry) =>
          entry.id === postId ? { ...entry, checklist } : entry,
        ),
      })
      return
    }
    const linkedTaskId = item.taskId
    const checklist = post.checklist.map((entry) =>
      entry.id === itemId ? { id: entry.id, title: entry.title, done: false } : entry,
    )
    this.persist({
      ...this.current,
      tasks: linkedTaskId
        ? this.current.tasks.filter((task) => task.id !== linkedTaskId)
        : this.current.tasks,
      sessions: linkedTaskId
        ? this.current.sessions.filter((session) => session.taskId !== linkedTaskId)
        : this.current.sessions,
      entries: linkedTaskId
        ? this.current.entries.filter((entry) => entry.taskId !== linkedTaskId)
        : this.current.entries,
      blogPosts: this.current.blogPosts.map((entry) =>
        entry.id === postId ? { ...entry, checklist } : entry,
      ),
    })
  }

  saveBlogGoal(goal: BlogGoal): void {
    const rest = this.current.blogGoals.filter(
      (item) => item.id !== goal.id && item.period !== goal.period,
    )
    this.persist({ ...this.current, blogGoals: [...rest, goal] })
  }

  deleteBlogGoal(goalId: string): void {
    this.persist({
      ...this.current,
      blogGoals: this.current.blogGoals.filter((item) => item.id !== goalId),
    })
  }

  saveBudgetItem(item: BudgetItem): void {
    const exists = this.current.budgetItems.some((entry) => entry.id === item.id)
    const budgetItems = exists
      ? this.current.budgetItems.map((entry) => (entry.id === item.id ? item : entry))
      : [...this.current.budgetItems, item]
    this.persist({ ...this.current, budgetItems })
  }

  deleteBudgetItem(itemId: string): void {
    this.persist({
      ...this.current,
      budgetItems: this.current.budgetItems.filter((item) => item.id !== itemId),
    })
  }

  saveHealthEvent(event: HealthEvent): void {
    const exists = this.current.healthEvents.some((item) => item.id === event.id)
    const healthEvents = exists
      ? this.current.healthEvents.map((item) => (item.id === event.id ? event : item))
      : [...this.current.healthEvents, event]
    this.persist({ ...this.current, healthEvents })
  }

  deleteHealthEvent(eventId: string): void {
    this.persist({
      ...this.current,
      healthEvents: this.current.healthEvents.filter((item) => item.id !== eventId),
    })
  }

  completeHealthEvent(eventId: string): void {
    const event = this.current.healthEvents.find((item) => item.id === eventId)
    if (!event || event.status === 'DONE') return
    const result = finishHealthEvent(event, this.today(), this.idFactory())
    const healthEvents = [
      ...this.current.healthEvents.filter((item) => item.id !== eventId),
      result.done,
      ...(result.next ? [result.next] : []),
    ]
    this.persist({ ...this.current, healthEvents })
  }

  savePetVaccination(vaccination: PetVaccination): void {
    const exists = this.current.petVaccinations.some((item) => item.id === vaccination.id)
    const petVaccinations = exists
      ? this.current.petVaccinations.map((item) => (item.id === vaccination.id ? vaccination : item))
      : [...this.current.petVaccinations, vaccination]
    this.persist({ ...this.current, petVaccinations })
  }

  deletePetVaccination(vaccinationId: string): void {
    this.persist({
      ...this.current,
      petVaccinations: this.current.petVaccinations.filter((item) => item.id !== vaccinationId),
    })
  }

  completePetVaccination(vaccinationId: string): void {
    const vaccination = this.current.petVaccinations.find((item) => item.id === vaccinationId)
    if (!vaccination) return
    const updated = finishPetVaccination(vaccination, this.today())
    this.persist({
      ...this.current,
      petVaccinations: this.current.petVaccinations.map((item) =>
        item.id === vaccinationId ? updated : item,
      ),
    })
  }

  saveRelationshipCheckin(checkin: RelationshipCheckin): void {
    // One check-in per date: saving the same date updates the existing entry.
    const rest = this.current.relationshipCheckins.filter(
      (item) => item.id !== checkin.id && item.date !== checkin.date,
    )
    const relationshipCheckins = [...rest, checkin].sort((a, b) => a.date.localeCompare(b.date))
    this.persist({ ...this.current, relationshipCheckins })
  }

  deleteRelationshipCheckin(checkinId: string): void {
    this.persist({
      ...this.current,
      relationshipCheckins: this.current.relationshipCheckins.filter((item) => item.id !== checkinId),
    })
  }

  saveChore(chore: Chore): void {
    const exists = this.current.chores.some((item) => item.id === chore.id)
    const chores = exists
      ? this.current.chores.map((item) => (item.id === chore.id ? chore : item))
      : [...this.current.chores, chore]
    this.persist({ ...this.current, chores })
  }

  deleteChore(choreId: string): void {
    this.persist({
      ...this.current,
      chores: this.current.chores.filter((item) => item.id !== choreId),
    })
  }

  completeChore(choreId: string): void {
    const chore = this.current.chores.find((item) => item.id === choreId)
    if (!chore || chore.status === 'DONE') return
    const result = FamilyEngine.completeChore(
      chore,
      this.today(),
      this.idFactory(),
      this.current.chores.map((item) => item.assignee),
    )
    const chores = [
      ...this.current.chores.filter((item) => item.id !== choreId),
      result.done,
      ...(result.next ? [result.next] : []),
    ]
    this.persist({ ...this.current, chores })
  }

  saveShoppingItem(item: ShoppingItem): void {
    const exists = this.current.shoppingItems.some((entry) => entry.id === item.id)
    const shoppingItems = exists
      ? this.current.shoppingItems.map((entry) => (entry.id === item.id ? item : entry))
      : [...this.current.shoppingItems, item]
    this.persist({ ...this.current, shoppingItems })
  }

  deleteShoppingItem(itemId: string): void {
    this.persist({
      ...this.current,
      shoppingItems: this.current.shoppingItems.filter((item) => item.id !== itemId),
    })
  }

  saveFamilyEvent(event: FamilyEvent): void {
    const exists = this.current.familyEvents.some((item) => item.id === event.id)
    const familyEvents = exists
      ? this.current.familyEvents.map((item) => (item.id === event.id ? event : item))
      : [...this.current.familyEvents, event]
    this.persist({ ...this.current, familyEvents })
  }

  deleteFamilyEvent(eventId: string): void {
    this.persist({
      ...this.current,
      familyEvents: this.current.familyEvents.filter((item) => item.id !== eventId),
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
