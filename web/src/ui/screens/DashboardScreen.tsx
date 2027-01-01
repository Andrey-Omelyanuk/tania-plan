import { useEffect, useMemo, useRef, useState } from 'react'
import {
  FamilyEngine,
  Periods,
  StatisticsEngine,
  BlogEngine,
  dateOf,
  effectiveHealthStatus,
  formatMinuteOfDay,
  makeTask,
  minuteOfDayAt,
  plusDays,
  type BlogPostStatus,
  type FamilyEvent,
} from '../../domain'
import { newId } from '../../data/ids'
import { timeZone, useNow, usePlannerData, useRepository } from '../PlannerContext'
import { ProgressBar, QuickAdd } from '../components'
import {
  deadlineClass,
  deadlineTone,
  dayMonth,
  formatMinutes,
  formatMoney,
  formatPoints,
  shortDayMonth,
  weekday,
} from '../format'
import { ChevronLeft, ChevronRight } from '../icons'
import { BlogModule } from '../blog/BlogModule'
import { FamilyModule, type FamilyTab } from '../family/FamilyModule'

type View =
  | { kind: 'OVERVIEW' }
  | { kind: 'BLOG'; startStatus?: BlogPostStatus }
  | { kind: 'FAMILY'; tab: FamilyTab }

interface Reminder {
  id: string
  text: string
  tone: 'overdue' | 'soon' | 'ok'
}

function blogGoalLabel(weekTarget: number, monthTarget: number): { target: number; period: string } {
  if (weekTarget > 0) return { target: weekTarget, period: 'за неделю' }
  return { target: monthTarget, period: 'за месяц' }
}

export function DashboardScreen({ onOpenDay }: { onOpenDay: () => void }) {
  const data = usePlannerData()
  const repository = useRepository()
  const now = useNow()
  const today = dateOf(now, timeZone)
  const nowMinute = minuteOfDayAt(now, timeZone)
  const [view, setView] = useState<View>({ kind: 'OVERVIEW' })
  const [collapsed, setCollapsed] = useState({ blog: false, family: false })
  const screenRef = useRef<HTMLDivElement>(null)

  // The dashboard scroll container is reused by detail pages; a card lower on the page
  // should open its module from the top, not keep the old scroll offset.
  useEffect(() => {
    screenRef.current?.scrollTo({ top: 0 })
  }, [view])

  const stats = useMemo(
    () =>
      StatisticsEngine.forPeriod({
        tasks: data.tasks,
        entries: data.entries,
        period: 'DAY',
        anchor: today,
      }),
    [data.tasks, data.entries, today],
  )

  const todayTasks = useMemo(
    () => Periods.tasksForHorizon(data.tasks, 'DAY', today),
    [data.tasks, today],
  )
  const nextTask = useMemo(() => {
    const candidates = data.tasks
      .filter(
        (task) =>
          task.scheduledDate === today &&
          task.startMinute !== null &&
          !task.completed &&
          !task.notDone &&
          task.startMinute + task.durationMinutes >= nowMinute,
      )
      .sort((a, b) => (a.startMinute ?? 0) - (b.startMinute ?? 0))
    return candidates[0] ?? null
  }, [data.tasks, today, nowMinute])

  const activeSession = data.sessions.find((session) => session.endedAtMillis === null)
  const activeTask = activeSession ? data.tasks.find((task) => task.id === activeSession.taskId) : null

  const blogSummary = useMemo(
    () => BlogEngine.summary({ posts: data.blogPosts, goals: data.blogGoals, today }),
    [data.blogPosts, data.blogGoals, today],
  )
  const blogGoal = blogGoalLabel(blogSummary.weekTarget, blogSummary.monthTarget)
  const blogDone = blogSummary.weekTarget > 0 ? blogSummary.weekPublished : blogSummary.monthPublished
  const blogTone = deadlineTone(blogSummary.nextDeadline, today)

  const budgetSummary = useMemo(
    () => FamilyEngine.budgetSummary(data.budgetItems, today),
    [data.budgetItems, today],
  )
  const budgetPercent =
    budgetSummary.planned <= 0
      ? 0
      : Math.min(Math.round((budgetSummary.actual / budgetSummary.planned) * 100), 100)

  const healthEvents = data.healthEvents
    .filter((event) => effectiveHealthStatus(event, today) !== 'DONE')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const healthCounts = FamilyEngine.healthCounts(data.healthEvents, today)
  const nearestHealth = healthEvents[0] ?? null
  const nextVaccination = [...data.petVaccinations]
    .filter((item) => item.doneDate === null)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null
  const healthOverdue = healthCounts.OVERDUE

  const pulse = useMemo(
    () => FamilyEngine.relationshipPulse(data.relationshipCheckins, today),
    [data.relationshipCheckins, today],
  )
  const openChores = FamilyEngine.openChores(data.chores)
  const choresToday = openChores.filter((chore) => chore.due === today)
  const nearestChore = [...openChores]
    .filter((chore) => chore.due !== null)
    .sort((a, b) => a.due!.localeCompare(b.due!))[0] ?? openChores[0] ?? null
  const openShopping = data.shoppingItems.filter((item) => !item.done).length
  const nextEvent: FamilyEvent | null = FamilyEngine.nextEvent(data.familyEvents, today)
  const activeReminders = FamilyEngine.activeReminders(data.familyEvents, today)

  const reminders = useMemo(() => {
    const list: Reminder[] = []
    for (const event of activeReminders) {
      list.push({
        id: `event-${event.id}`,
        text: `Событие «${event.title}» — ${event.date === today ? 'сегодня' : 'завтра'}${event.time ? ` в ${event.time}` : ''}`,
        tone: 'soon',
      })
    }
    for (const event of data.healthEvents) {
      const status = effectiveHealthStatus(event, today)
      if (status === 'DONE') continue
      if (event.dueDate <= plusDays(today, 3)) {
        list.push({
          id: `health-${event.id}`,
          text: status === 'OVERDUE' ? `Просрочено: ${event.subject} (${dayMonth(event.dueDate)})` : `Скоро: ${event.subject} (${dayMonth(event.dueDate)})`,
          tone: status === 'OVERDUE' ? 'overdue' : 'soon',
        })
      }
    }
    for (const item of data.petVaccinations) {
      if (item.doneDate === null && item.dueDate <= plusDays(today, 3)) {
        list.push({
          id: `vet-${item.id}`,
          text: `Прививка: ${item.pet} — ${item.vaccine} (${dayMonth(item.dueDate)})`,
          tone: item.dueDate < today ? 'overdue' : 'soon',
        })
      }
    }
    for (const payment of budgetSummary.payments) {
      if (payment.date <= plusDays(today, 3)) {
        list.push({
          id: `payment-${payment.id}`,
          text: `Платёж: ${payment.title || 'обязательный платёж'} — ${dayMonth(payment.date)}`,
          tone: payment.date < today ? 'overdue' : 'soon',
        })
      }
    }
    for (const post of data.blogPosts) {
      const tone = BlogEngine.deadlineState(post, today)
      if (tone && (tone === 'overdue' || tone === 'soon') && post.deadline) {
        list.push({
          id: `blog-${post.id}`,
          text: `Дедлайн поста «${post.title}» — ${dayMonth(post.deadline)}`,
          tone,
        })
      }
    }
    return list.slice(0, 3)
  }, [activeReminders, data.healthEvents, data.petVaccinations, data.blogPosts, budgetSummary.payments, today])

  if (view.kind === 'BLOG') {
    return (
      <div className="screen dashboard" ref={screenRef}>
        <BlogModule
          key={view.startStatus ?? 'blog'}
          startNew={view.startStatus ? { status: view.startStatus } : undefined}
          onBack={() => setView({ kind: 'OVERVIEW' })}
        />
      </div>
    )
  }
  if (view.kind === 'FAMILY') {
    return (
      <div className="screen dashboard" ref={screenRef}>
        <FamilyModule
          key={view.tab}
          initialTab={view.tab}
          onBack={() => setView({ kind: 'OVERVIEW' })}
        />
      </div>
    )
  }

  const setCardCollapsed = (card: 'blog' | 'family') =>
    setCollapsed((current) => ({ ...current, [card]: !current[card] }))

  return (
    <div className="screen dashboard" ref={screenRef}>
      <header className="dashboard-today">
        <div className="dashboard-today__head">
          <div>
            <h1 className="screen__title">Сегодня</h1>
            <div className="screen__subtitle dashboard-today__date">
              {dayMonth(today)}, {weekday(today)}
            </div>
          </div>
          <button type="button" className="button button--small" onClick={onOpenDay}>
            Открыть день
          </button>
        </div>

        <div className="dashboard-today__stats">
          <div className="today-stat">
            <span className="today-stat__label">Выполнено</span>
            <span className="today-stat__value">
              {stats.completedTasks}/{stats.totalTasks}
            </span>
          </div>
          <div className="today-stat">
            <span className="today-stat__label">План</span>
            <span className="today-stat__value">{formatMinutes(stats.plannedMinutes)}</span>
          </div>
          <div className="today-stat">
            <span className="today-stat__label">Факт</span>
            <span className="today-stat__value">{formatMinutes(stats.actualMinutes)}</span>
          </div>
          <div className="today-stat">
            <span className="today-stat__label">Баллы</span>
            <span className="today-stat__value">{formatPoints(stats.points)}</span>
          </div>
        </div>

        <QuickAdd
          label="Новая задача на сегодня"
          placeholder="+ Задача"
          submitLabel="Добавить задачу"
          onAdd={(title) =>
            repository.addTask(
              makeTask({
                id: newId(),
                title,
                horizon: 'DAY',
                dueDate: today,
                createdAtMillis: Date.now(),
              }),
            )
          }
        />

        {todayTasks.length === 0 && (
          <div className="panel__text">На сегодня задач нет — добавьте первую в поле выше.</div>
        )}
        {activeTask && (
          <div className="dashboard-today__now">
            <span className="pulse" aria-hidden="true" /> Идёт трекинг: {activeTask.title}
          </div>
        )}
        {nextTask && (
          <div className="dashboard-today__next">
            Ближайшая задача: {formatMinuteOfDay(nextTask.startMinute!)} — {nextTask.title}
          </div>
        )}

        {reminders.length > 0 && (
          <section className="dashboard-reminders" aria-label="Напоминания">
            <div className="section-title">Напоминания</div>
            <div className="record-list">
              {reminders.map((reminder) => (
                <div className={`reminder-item deadline--${reminder.tone}`} key={reminder.id}>
                  {reminder.text}
                </div>
              ))}
            </div>
          </section>
        )}
      </header>

      <div className="dashboard-grid">
        <section className="dash-card" aria-label="Прогресс по блогу">
          <div className="dash-card__head">
            <div>
              <div className="dash-card__title">Прогресс по блогу</div>
              <div className="dash-card__subtitle">Конвейер, ритм и цель</div>
            </div>
            <div className="dash-card__buttons">
              <button
                type="button"
                className="icon-button icon-button--small"
                aria-label={collapsed.blog ? 'Развернуть виджет «Прогресс по блогу»' : 'Свернуть виджет «Прогресс по блогу»'}
                aria-expanded={!collapsed.blog}
                onClick={() => setCardCollapsed('blog')}
              >
                {collapsed.blog ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
              <button
                type="button"
                className="button button--small"
                aria-label="Открыть модуль «Прогресс по блогу»"
                onClick={() => setView({ kind: 'BLOG' })}
              >
                Открыть
              </button>
            </div>
          </div>

          {!collapsed.blog && (
            <div className="dash-card__body">
              {data.blogPosts.length === 0 ? (
                <div className="dash-empty">
                  <div className="dash-empty__title">Постов пока нет</div>
                  <p className="panel__text">
                    Начните с идеи или черновика — цель, ритм и календарь появятся здесь.
                  </p>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => setView({ kind: 'BLOG', startStatus: 'DRAFT' })}
                  >
                    Создать первый пост
                  </button>
                </div>
              ) : (
                <>
                  <div className="dash-metrics">
                    <div className="dash-metric">
                      <span className="dash-metric__label">Опубликовано / цель</span>
                      {blogGoal.target > 0 ? (
                        <>
                          <span className="dash-metric__value">
                            {blogDone}/{blogGoal.target}
                          </span>
                          <span className="dash-metric__sub">{blogGoal.period}</span>
                        </>
                      ) : (
                        <>
                          <span className="dash-metric__value">{blogDone}</span>
                          <button
                            type="button"
                            className="text-button dash-goal-cta"
                            onClick={() => setView({ kind: 'BLOG' })}
                          >
                            Задать цель
                          </button>
                        </>
                      )}
                    </div>
                    <div className="dash-metric">
                      <span className="dash-metric__label">В работе</span>
                      <span className="dash-metric__value">{blogSummary.inWork}</span>
                    </div>
                    <div className="dash-metric">
                      <span className="dash-metric__label">Бэклог</span>
                      <span className="dash-metric__value">{blogSummary.backlog}</span>
                    </div>
                    <div className="dash-metric">
                      <span className="dash-metric__label">Ближайшая публикация</span>
                      <span className={`dash-metric__value ${blogTone ? `deadline--${blogTone}` : ''}`}>
                        {blogSummary.nextPost?.deadline ? shortDayMonth(blogSummary.nextPost.deadline) : '—'}
                      </span>
                      <span className="dash-metric__sub">
                        {blogSummary.nextPost?.title || 'нет запланированных'}
                      </span>
                    </div>
                    <div className="dash-metric">
                      <span className="dash-metric__label">Ритм за 4 недели</span>
                      <span className="blog-rhythm" role="img" aria-label="Ритм публикаций за 4 недели">
                        {blogSummary.rhythm.slice(-4).map((cell) => (
                          <span
                            key={cell.weekStart}
                            className={cell.count > 0 ? 'blog-rhythm__bar is-active' : 'blog-rhythm__bar'}
                            data-count={cell.count}
                            title={`Неделя ${shortDayMonth(cell.weekStart)}: ${cell.count}`}
                            style={{ height: `${Math.max(5, Math.min(cell.count, 4) * 7)}px` }}
                          />
                        ))}
                      </span>
                      <span className="dash-metric__sub">точки — недели с публикациями</span>
                    </div>
                  </div>
                  <div className="dash-actions">
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => setView({ kind: 'BLOG', startStatus: 'IDEA' })}
                    >
                      + Идея
                    </button>
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => setView({ kind: 'BLOG', startStatus: 'DRAFT' })}
                    >
                      + Черновик
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <section className="dash-card" aria-label="Семья">
          <div className="dash-card__head">
            <div>
              <div className="dash-card__title">Семья</div>
              <div className="dash-card__subtitle">Самое срочное</div>
            </div>
            <div className="dash-card__buttons">
              <button
                type="button"
                className="icon-button icon-button--small"
                aria-label={collapsed.family ? 'Развернуть виджет «Семья»' : 'Свернуть виджет «Семья»'}
                aria-expanded={!collapsed.family}
                onClick={() => setCardCollapsed('family')}
              >
                {collapsed.family ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
              <button
                type="button"
                className="button button--small"
                aria-label="Открыть модуль «Семья»"
                onClick={() => setView({ kind: 'FAMILY', tab: 'BUDGET' })}
              >
                Открыть
              </button>
            </div>
          </div>

          {!collapsed.family && (
            <div className="dash-card__body family-widget">
              <div className="family-widget-row">
                <button
                  type="button"
                  className="family-widget-row__open"
                  onClick={() => setView({ kind: 'FAMILY', tab: 'BUDGET' })}
                >
                  <span className="family-widget-row__title">Бюджет</span>
                  <span className="family-widget-row__text">
                    {budgetSummary.planned > 0
                      ? `Потрачено ${formatMoney(budgetSummary.actual)} / ${formatMoney(budgetSummary.planned)} / ${
                          budgetSummary.planned - budgetSummary.actual >= 0
                            ? `остаток ${formatMoney(budgetSummary.planned - budgetSummary.actual)}`
                            : `перерасход ${formatMoney(budgetSummary.actual - budgetSummary.planned)}`
                        }`
                      : `Потрачено ${formatMoney(budgetSummary.actual)} · лимит не задан`}
                  </span>
                  {budgetSummary.planned > 0 && (
                    <ProgressBar percent={budgetPercent} label="Потрачено от плана" />
                  )}
                  {budgetSummary.nearestPayment && (
                    <span className="family-widget-row__sub">
                      Ближайший платёж: {budgetSummary.nearestPayment.title || 'платёж'} ·{' '}
                      <span className={deadlineClass(budgetSummary.nearestPayment.date, today)}>
                        {shortDayMonth(budgetSummary.nearestPayment.date)}
                      </span>
                    </span>
                  )}
                </button>
                <div className="family-widget-row__actions">
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setView({ kind: 'FAMILY', tab: 'BUDGET' })}
                  >
                    + Расход
                  </button>
                  {budgetSummary.nearestPayment && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() =>
                        repository.saveBudgetItem({
                          ...budgetSummary.nearestPayment!,
                          actual:
                            budgetSummary.nearestPayment!.planned > 0
                              ? budgetSummary.nearestPayment!.planned
                              : 1,
                        })
                      }
                    >
                      Оплатить
                    </button>
                  )}
                </div>
              </div>

              <div className="family-widget-row">
                <button
                  type="button"
                  className="family-widget-row__open"
                  onClick={() => setView({ kind: 'FAMILY', tab: 'HEALTH' })}
                >
                  <span className="family-widget-row__title">Здоровье и питомцы</span>
                  <span className="family-widget-row__text">
                    {healthOverdue > 0 ? (
                      <span className="deadline--overdue">Просрочено: {healthOverdue}</span>
                    ) : (
                      'Просроченных нет'
                    )}
                    {nextVaccination && ` · прививка: ${shortDayMonth(nextVaccination.dueDate)}`}
                  </span>
                  {nearestHealth && (
                    <span className="family-widget-row__sub">
                      Ближайшее: {nearestHealth.subject} · {shortDayMonth(nearestHealth.dueDate)}
                    </span>
                  )}
                </button>
                <div className="family-widget-row__actions">
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setView({ kind: 'FAMILY', tab: 'HEALTH' })}
                  >
                    + Прививка
                  </button>
                  {nearestHealth && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => repository.completeHealthEvent(nearestHealth.id)}
                    >
                      Готово
                    </button>
                  )}
                </div>
              </div>

              <div className="family-widget-row">
                <button
                  type="button"
                  className="family-widget-row__open"
                  onClick={() => setView({ kind: 'FAMILY', tab: 'RELATIONSHIPS' })}
                >
                  <span className="family-widget-row__title">Отношения</span>
                  <span className="family-widget-row__text">
                    Пульс недели: {pulse.currentWeekMood === null ? '—' : `${formatPoints(pulse.currentWeekMood)}/5`} ·
                    ритуалы: {pulse.ritualsDone}/5
                  </span>
                  <span className="family-widget-row__sub">
                    {pulse.topic ? `Тема для разговора: ${pulse.topic}` : 'Тема для разговора: пока нет'}
                  </span>
                </button>
                <div className="family-widget-row__actions">
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setView({ kind: 'FAMILY', tab: 'RELATIONSHIPS' })}
                  >
                    + Чек-ин
                  </button>
                </div>
              </div>

              <div className="family-widget-row">
                <button
                  type="button"
                  className="family-widget-row__open"
                  onClick={() => setView({ kind: 'FAMILY', tab: 'CHORES' })}
                >
                  <span className="family-widget-row__title">Быт</span>
                  <span className="family-widget-row__text">
                    Дел открыто: {openChores.length} · сегодня: {choresToday.length} · покупок: {openShopping}
                  </span>
                  {nearestChore && (
                    <span className="family-widget-row__sub">
                      Ближайшее дело: {nearestChore.title}
                      {nearestChore.due && ` · ${shortDayMonth(nearestChore.due)}`}
                    </span>
                  )}
                </button>
                <div className="family-widget-row__actions">
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setView({ kind: 'FAMILY', tab: 'CHORES' })}
                  >
                    + Дело
                  </button>
                  {nearestChore && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => repository.completeChore(nearestChore.id)}
                    >
                      Готово
                    </button>
                  )}
                </div>
              </div>

              <div className="family-widget-row">
                <button
                  type="button"
                  className="family-widget-row__open"
                  onClick={() => setView({ kind: 'FAMILY', tab: 'EVENTS' })}
                >
                  <span className="family-widget-row__title">События семьи</span>
                  <span className="family-widget-row__text">
                    {nextEvent
                      ? `${nextEvent.title} · ${shortDayMonth(nextEvent.date)}${nextEvent.time ? ` ${nextEvent.time}` : ''}`
                      : 'Событий не запланировано'}
                  </span>
                  {activeReminders.length > 0 && (
                    <span className="family-widget-row__sub deadline--soon">
                      Напоминание: {activeReminders[0]!.title}
                    </span>
                  )}
                </button>
                <div className="family-widget-row__actions">
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setView({ kind: 'FAMILY', tab: 'EVENTS' })}
                  >
                    + Событие
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
