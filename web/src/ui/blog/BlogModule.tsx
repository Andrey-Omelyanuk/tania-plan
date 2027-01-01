import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  BLOG_GOAL_LABEL,
  BLOG_POST_STATUSES,
  BLOG_STATUS_LABEL,
  BlogEngine,
  PeriodCalendar,
  Periods,
  dateOf,
  dateParts,
  localDate,
  newBlogPost,
  plusMonths,
  type BlogGoalPeriod,
  type BlogPost,
  type BlogPostStatus,
  type LocalDate,
} from '../../domain'
import { newId } from '../../data/ids'
import { timeZone, useNow, usePlannerData, useRepository } from '../PlannerContext'
import { Field, QuickAdd, Segmented, Sheet } from '../components'
import { deadlineClass, monthName, shortDayMonth } from '../format'
import { Check, ChevronLeft } from '../icons'

const STATUS_FILTERS: ReadonlyArray<readonly [BlogPostStatus | 'ALL', string]> = [
  ['ALL', 'Все'],
  ['IDEA', 'Идея'],
  ['MONTAGE', 'Монтаж'],
  ['PUBLISHED', 'Опубликовано'],
]

function wordsLabel(count: number): string {
  return `${count} слов`
}

export function BlogModule({
  onBack,
  startNew,
}: {
  onBack?: () => void
  startNew?: { status: BlogPostStatus }
}) {
  const data = usePlannerData()
  const repository = useRepository()
  const now = useNow()
  const today = dateOf(now, timeZone)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<BlogPostStatus | 'ALL'>('ALL')
  const [tagFilter, setTagFilter] = useState('ALL')
  const [monthCursor, setMonthCursor] = useState<LocalDate>(localDate(dateParts(today).year, dateParts(today).month, 1))
  const [goalPeriod, setGoalPeriod] = useState<BlogGoalPeriod>('WEEK')
  const [goalInput, setGoalInput] = useState('2')
  const [draft, setDraft] = useState<BlogPost | null>(() =>
    startNew ? newBlogPost(newId(), { status: startNew.status }) : null,
  )
  const [draftError, setDraftError] = useState<string | null>(null)
  const [newItems, setNewItems] = useState<Record<string, string>>({})

  const summary = useMemo(
    () => BlogEngine.summary({ posts: data.blogPosts, goals: data.blogGoals, today }),
    [data.blogPosts, data.blogGoals, today],
  )
  const goal = BlogEngine.goalFor(data.blogGoals, goalPeriod)
  const goalTarget = goal?.target ?? 0
  const goalPublished = BlogEngine.publishedInPeriod(data.blogPosts, goalPeriod, today)

  useEffect(() => {
    const target = BlogEngine.goalFor(data.blogGoals, goalPeriod)?.target
    setGoalInput(String(target && target > 0 ? target : goalPeriod === 'WEEK' ? 2 : 8))
  }, [data.blogGoals, goalPeriod])

  const allTags = useMemo(
    () => [...new Set(data.blogPosts.flatMap((post) => post.tags))].sort((a, b) => a.localeCompare(b, 'ru')),
    [data.blogPosts],
  )
  const query = search.trim().toLowerCase()
  const filtered = data.blogPosts.filter((post) => {
    if (statusFilter !== 'ALL' && post.status !== statusFilter) return false
    if (tagFilter !== 'ALL' && !post.tags.includes(tagFilter)) return false
    if (!query) return true
    return (
      post.title.toLowerCase().includes(query) ||
      post.tags.some((tag) => tag.toLowerCase().includes(query)) ||
      post.url.toLowerCase().includes(query) ||
      post.checklist.some((item) => item.title.toLowerCase().includes(query))
    )
  })

  const heatmap = BlogEngine.rhythm(data.blogPosts, today, 12)
  const totals = BlogEngine.monthlyTotals(data.blogPosts, today, 6)
  const maxPosts = Math.max(1, ...totals.map((item) => item.cumulativePosts))
  const maxWords = Math.max(1, ...totals.map((item) => item.cumulativeWords))
  const monthRange = Periods.range('MONTH', monthCursor)
  const monthPublished = BlogEngine.publishedByDate(data.blogPosts, monthRange.start, monthRange.endInclusive)
  const monthPlanned = BlogEngine.plannedByDate(data.blogPosts, monthRange.start, monthRange.endInclusive)
  const analytics = BlogEngine.analyticsSeries(data.blogPosts)
  const hasAnalytics = BlogEngine.hasAnalytics(data.blogPosts)
  const maxViews = Math.max(1, ...analytics.map((point) => point.views))
  const averageReadRate =
    analytics.length === 0
      ? 0
      : Math.round(analytics.reduce((sum, point) => sum + point.readRate, 0) / analytics.length)
  const analyticsPoints = analytics
    .map((point, index) => {
      const x = 4 + (index * 188) / Math.max(analytics.length - 1, 1)
      const y = 44 - (point.views / maxViews) * 36
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  const ringRadius = 34
  const ringLength = 2 * Math.PI * ringRadius
  const goalPercent = goalTarget <= 0 ? 0 : Math.min(goalPublished / goalTarget, 1)
  const goalsInPeriod = BlogEngine.publishedInPeriod(data.blogPosts, goalPeriod, today)

  const openPost = (post: BlogPost) => {
    setDraft({ ...post, tags: [...post.tags], checklist: post.checklist ?? [] })
    setDraftError(null)
  }

  const saveDraft = (event: FormEvent) => {
    event.preventDefault()
    if (!draft) return
    if (!draft.title.trim()) {
      setDraftError('Введите заголовок')
      return
    }
    repository.saveBlogPost({ ...draft, title: draft.title.trim() })
    setDraft(null)
  }

  const setStatus = (post: BlogPost, status: BlogPostStatus) => {
    repository.saveBlogPost({
      ...post,
      status,
      publishedAt:
        status === 'PUBLISHED' ? post.publishedAt ?? today : status === post.status ? post.publishedAt : null,
    })
  }

  return (
    <div className="module-page blog-module">
      <div className="module-head">
        {onBack && (
          <button type="button" className="text-button module-back" onClick={onBack}>
            <ChevronLeft size={18} /> Назад
          </button>
        )}
        <h1 className="module-title">Прогресс по блогу</h1>
        <button
          type="button"
          className="button button--primary module-add"
          onClick={() => {
            setDraft(newBlogPost(newId(), { status: 'IDEA' }))
            setDraftError(null)
          }}
        >
          Новый пост
        </button>
      </div>

      <div className="module-filters">
        <input
          className="input"
          type="search"
          aria-label="Поиск по блогу"
          placeholder="Поиск постов и тегов"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Segmented label="Фильтр по статусу" options={STATUS_FILTERS} value={statusFilter} onChange={setStatusFilter} />
        <select
          className="input module-select"
          aria-label="Фильтр по тегу"
          value={tagFilter}
          onChange={(event) => setTagFilter(event.target.value)}
        >
          <option value="ALL">Все теги</option>
          {allTags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      </div>

      <QuickAdd
        label="Новая идея поста"
        placeholder="Быстро добавить идею в бэклог"
        submitLabel="Добавить идею"
        onAdd={(title) => repository.saveBlogPost(newBlogPost(newId(), { title, status: 'IDEA' }))}
      />

      <div className="blog-top">
        <section className="panel blog-goal" aria-label="Цель блога">
          <div className="panel__title">Цель публикаций</div>
          <Segmented
            label="Период цели"
            options={[
              ['WEEK', 'Неделя'],
              ['MONTH', 'Месяц'],
            ]}
            value={goalPeriod}
            onChange={setGoalPeriod}
          />
          <div className="blog-goal__body">
            <svg className="blog-ring" viewBox="0 0 84 84" role="img" aria-label="Кольцо прогресса цели">
              <circle className="blog-ring__track" cx="42" cy="42" r={ringRadius} />
              <circle
                className="blog-ring__fill"
                cx="42"
                cy="42"
                r={ringRadius}
                strokeDasharray={ringLength}
                strokeDashoffset={ringLength * (1 - goalPercent)}
                transform="rotate(-90 42 42)"
              />
              <text x="42" y="47" textAnchor="middle" className="blog-ring__text">
                {goalPublished}/{goalTarget}
              </text>
            </svg>
            <div className="blog-goal__info">
              <div className="blog-goal__label">
                {goalTarget > 0
                  ? `${goalPublished} из ${goalTarget} постов ${BLOG_GOAL_LABEL[goalPeriod]}`
                  : 'Цель пока не задана'}
              </div>
              <div className="panel__text">За этот период опубликовано: {goalsInPeriod}</div>
              <div className="blog-goal__edit">
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="Цель публикаций"
                  value={goalInput}
                  onChange={(event) => setGoalInput(event.target.value.replace(/[^\d]/g, ''))}
                />
                <button
                  type="button"
                  className="button button--small"
                  onClick={() => {
                    const target = Number(goalInput)
                    if (!Number.isInteger(target) || target <= 0) return
                    repository.saveBlogGoal({
                      id: goal?.id ?? newId(),
                      period: goalPeriod,
                      target,
                    })
                  }}
                >
                  Сохранить цель
                </button>
              </div>
            </div>
          </div>
        </section>

        {hasAnalytics && (
          <section className="panel blog-analytics" aria-label="Аналитика блога">
            <div className="panel__title">Аналитика</div>
            <div className="blog-analytics__body">
              <svg viewBox="0 0 196 48" className="sparkline" role="img" aria-label="Просмотры публикаций">
                <polyline points={analyticsPoints} className="sparkline__line" />
                {analytics.map((point, index) => {
                  const x = 4 + (index * 188) / Math.max(analytics.length - 1, 1)
                  const y = 44 - (point.views / maxViews) * 36
                  return <circle key={point.date} cx={x} cy={y} r="2.2" className="sparkline__point" />
                })}
              </svg>
              <div className="panel__text">
                Просмотры: {analytics.at(-1)?.views ?? 0} · дочитываемость {averageReadRate}%
              </div>
            </div>
          </section>
        )}
      </div>

      <section className="blog-kanban" aria-label="Канбан блога">
        {BLOG_POST_STATUSES.map((status) => {
          const column = filtered.filter((post) => post.status === status)
          return (
            <div className="blog-column" key={status} data-status={status}>
              <div className="blog-column__head">
                <span>{BLOG_STATUS_LABEL[status]}</span>
                <span className="blog-column__count">{column.length}</span>
              </div>
              <div className="blog-column__cards">
                {column.map((post) => (
                  <article className="blog-card" key={post.id}>
                    <button type="button" className="blog-card__title" onClick={() => openPost(post)}>
                      {post.title || 'Без названия'}
                    </button>
                    {post.status === 'PUBLISHED' ? (
                      <>
                        {post.tags.length > 0 && (
                          <div className="tag-row">
                            {post.tags.map((tag) => (
                              <span className="tag" key={tag}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="blog-card__meta">
                          {post.publishedAt ? (
                            <span>вышел {shortDayMonth(post.publishedAt)}</span>
                          ) : post.deadline ? (
                            <span className={deadlineClass(post.deadline, today)}>
                              дедлайн {shortDayMonth(post.deadline)}
                            </span>
                          ) : (
                            <span>без дедлайна</span>
                          )}
                          <span>{wordsLabel(post.wordCount)}</span>
                        </div>
                        {post.url && (
                          <a
                            className="blog-card__link"
                            href={post.url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(event) => event.stopPropagation()}
                          >
                            Ссылка
                          </a>
                        )}
                      </>
                    ) : (
                      <div className="blog-checklist">
                        {post.checklist.map((item) => (
                          <div className="blog-checklist__item" key={item.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.done}
                              aria-label={`${item.done ? 'Снять отметку' : 'Отметить'}: ${item.title}`}
                              className={item.done ? 'blog-checklist__check is-done' : 'blog-checklist__check'}
                              onClick={() => repository.toggleBlogChecklistItem(post.id, item.id)}
                            >
                              {item.done && <Check size={13} />}
                            </button>
                            <span className={item.done ? 'blog-checklist__text is-done' : 'blog-checklist__text'}>
                              {item.title}
                            </span>
                          </div>
                        ))}
                        <form
                          className="blog-checklist__add"
                          onSubmit={(event) => {
                            event.preventDefault()
                            const value = (newItems[post.id] ?? '').trim()
                            if (!value) return
                            repository.addBlogChecklistItem(post.id, value)
                            setNewItems((current) => ({ ...current, [post.id]: '' }))
                          }}
                        >
                          <input
                            className="input input--small"
                            aria-label={`Новый пункт: ${post.title}`}
                            placeholder="+ пункт"
                            value={newItems[post.id] ?? ''}
                            onChange={(event) =>
                              setNewItems((current) => ({ ...current, [post.id]: event.target.value }))
                            }
                          />
                          <button
                            type="submit"
                            className="button button--small"
                            aria-label={`Добавить пункт: ${post.title}`}
                            disabled={!(newItems[post.id] ?? '').trim()}
                          >
                            +
                          </button>
                        </form>
                      </div>
                    )}
                    <div className="blog-card__actions">
                      <select
                        className="input input--small"
                        aria-label={`Статус поста «${post.title}»`}
                        value={post.status}
                        onChange={(event) => setStatus(post, event.target.value as BlogPostStatus)}
                      >
                        {BLOG_POST_STATUSES.map((value) => (
                          <option key={value} value={value}>
                            {BLOG_STATUS_LABEL[value]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="icon-button icon-button--small"
                        aria-label={`Удалить пост: ${post.title}`}
                        onClick={() => repository.deleteBlogPost(post.id)}
                      >
                        ×
                      </button>
                    </div>
                  </article>
                ))}
                {column.length === 0 && (
                  <div className="blog-column__empty">
                    <span>Пусто</span>
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Добавить пост: ${BLOG_STATUS_LABEL[status]}`}
                      onClick={() => {
                        setDraft(newBlogPost(newId(), { status }))
                        setDraftError(null)
                      }}
                    >
                      + Добавить
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </section>

      <div className="blog-grid">
        <section className="panel" aria-label="Календарь публикаций">
          <div className="panel__title blog-calendar__head">
            <span>
              Календарь публикаций · {monthName(monthCursor)} {dateParts(monthCursor).year}
            </span>
          </div>
          <div className="blog-calendar__nav">
            <button
              type="button"
              className="button button--small"
              aria-label="Предыдущий месяц"
              onClick={() => setMonthCursor(plusMonths(monthCursor, -1))}
            >
              ←
            </button>
            <button
              type="button"
              className="button button--small"
              aria-label="Следующий месяц"
              onClick={() => setMonthCursor(plusMonths(monthCursor, 1))}
            >
              →
            </button>
          </div>
          <div className="blog-calendar" role="group" aria-label="Календарь публикаций месяца">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((name) => (
              <div className="blog-calendar__weekday" key={name}>
                {name}
              </div>
            ))}
            {PeriodCalendar.monthGrid(monthCursor)
              .flat()
              .map((day, index) => {
                if (day === null) {
                  return <div key={`blank-${index}`} className="blog-calendar__blank" />
                }
                const published = data.blogPosts.filter(
                  (post) => post.status === 'PUBLISHED' && post.publishedAt === day,
                )
                const planned = data.blogPosts.filter(
                  (post) => post.status !== 'PUBLISHED' && post.deadline === day,
                )
                const tone =
                  day === today
                    ? 'blog-calendar__day is-today'
                    : published.length > 0
                      ? 'blog-calendar__day has-published'
                      : planned.length > 0
                        ? 'blog-calendar__day has-planned'
                        : 'blog-calendar__day'
                const label = [
                  `День ${dateParts(day).day}`,
                  ...published.map((post) => `опубликовано: ${post.title}`),
                  ...planned.map((post) => `запланировано: ${post.title}`),
                ].join(', ')
                return (
                  <div className={tone} key={day} data-date={day} aria-label={label} title={label}>
                    <span>{dateParts(day).day}</span>
                    {published.length > 0 && <span className="blog-calendar__mark blog-calendar__mark--published" />}
                    {planned.length > 0 && <span className="blog-calendar__mark blog-calendar__mark--planned" />}
                  </div>
                )
              })}
          </div>
          <div className="blog-calendar__legend">
            <span>
              <i className="blog-calendar__mark blog-calendar__mark--published" /> Опубликовано
            </span>
            <span>
              <i className="blog-calendar__mark blog-calendar__mark--planned" /> Запланировано
            </span>
          </div>
          {(monthPublished.length > 0 || monthPlanned.length > 0) && (
            <div className="blog-calendar__list">
              {monthPublished.map((post) => (
                <div className="record-row__meta" key={post.id}>
                  {shortDayMonth(post.publishedAt!)} — опубликовано: {post.title}
                </div>
              ))}
              {monthPlanned.map((post) => (
                <div className="record-row__meta" key={post.id}>
                  {shortDayMonth(post.deadline!)} — запланировано: {post.title}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-label="Ритм публикаций">
          <div className="panel__title">Ритм публикаций по неделям</div>
          <div className="blog-heatmap" role="img" aria-label="Heatmap публикаций по неделям">
            {heatmap.map((week) => (
              <div
                className="blog-heatmap__week"
                key={week.weekStart}
                title={`Неделя ${shortDayMonth(week.weekStart)}: ${week.count}`}
                aria-label={`Неделя ${shortDayMonth(week.weekStart)}: ${week.count}`}
              >
                {week.days.map((active, dayIndex) => (
                  <span
                    key={dayIndex}
                    className={
                      active
                        ? week.count >= 3
                          ? 'blog-heatmap__day is-level-4'
                          : week.count === 2
                            ? 'blog-heatmap__day is-level-3'
                            : 'blog-heatmap__day is-level-2'
                        : 'blog-heatmap__day'
                    }
                  />
                ))}
                <span className="blog-heatmap__label">{week.count}</span>
              </div>
            ))}
          </div>
          <div className="panel__text">
            Последние недели: {summary.rhythm.map((cell) => cell.count).join(' · ')}
          </div>
        </section>
      </div>

      <section className="panel" aria-label="Бэклог идей">
        <div className="panel__title">Бэклог идей</div>
        {data.blogPosts.filter((post) => post.status === 'IDEA').length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Идей пока нет — добавьте первую.</div>
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => {
                setDraft(newBlogPost(newId(), { status: 'IDEA' }))
                setDraftError(null)
              }}
            >
              Добавить идею
            </button>
          </div>
        ) : (
          <div className="record-list">
            {data.blogPosts
              .filter((post) => post.status === 'IDEA')
              .map((post) => (
                <div className="record-row" key={post.id}>
                  <div className="record-row__body">
                    <button type="button" className="record-row__title record-row__button" onClick={() => openPost(post)}>
                      {post.title || 'Без названия'}
                    </button>
                    <div className="record-row__meta">
                      {post.tags.length > 0 ? post.tags.join(', ') : 'без тегов'}
                      {post.deadline && (
                        <>
                          {' · '}
                          <span className={deadlineClass(post.deadline, today)}>
                            дедлайн {shortDayMonth(post.deadline)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() => setStatus(post, 'MONTAGE')}
                  >
                    В монтаж
                  </button>
                </div>
              ))}
          </div>
        )}
      </section>

      <section className="panel" aria-label="Накопительный график">
        <div className="panel__title">Посты и слова по месяцам (накопительно)</div>
        <div className="blog-chart" role="img" aria-label="Накопительный график постов и слов">
          {totals.map((item) => (
            <div
              className="blog-chart__col"
              key={item.monthStart}
              title={`${monthName(item.monthStart)}: ${item.cumulativePosts} постов, ${item.cumulativeWords} слов`}
            >
              <div className="blog-chart__bars">
                <div
                  className="blog-chart__bar blog-chart__bar--posts"
                  style={{ height: `${Math.max(4, (item.cumulativePosts / maxPosts) * 100)}%` }}
                />
                <div
                  className="blog-chart__bar blog-chart__bar--words"
                  style={{ height: `${Math.max(4, (item.cumulativeWords / maxWords) * 100)}%` }}
                />
              </div>
              <span className="blog-chart__value">{item.cumulativePosts}</span>
              <span className="blog-chart__label">{shortDayMonth(item.monthStart)}</span>
            </div>
          ))}
        </div>
        <div className="blog-chart__legend">
          <span>
            <i className="blog-chart__swatch blog-chart__swatch--posts" /> Посты (накопительно)
          </span>
          <span>
            <i className="blog-chart__swatch blog-chart__swatch--words" /> Слова (накопительно)
          </span>
        </div>
      </section>

      {draft && (
        <Sheet open title={draft.title || 'Пост'} onClose={() => setDraft(null)}>
          <form className="form" onSubmit={saveDraft}>
            <Field label="Заголовок">
              <input
                className="input"
                aria-label="Заголовок поста"
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </Field>
            <div className="field">
              <span className="field__label">Статус</span>
              <Segmented
                label="Статус поста"
                options={BLOG_POST_STATUSES.map((status) => [status, BLOG_STATUS_LABEL[status]] as const)}
                value={draft.status}
                onChange={(status) => setDraft({ ...draft, status })}
              />
            </div>
            <Field label="Теги (через запятую)">
              <input
                className="input"
                aria-label="Теги поста"
                value={draft.tags.join(', ')}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    tags: event.target.value
                      .split(',')
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>
            <Field label="Дедлайн">
              <input
                className="input"
                type="date"
                aria-label="Дедлайн поста"
                value={draft.deadline ?? ''}
                onChange={(event) => setDraft({ ...draft, deadline: event.target.value || null })}
              />
            </Field>
            {draft.status === 'PUBLISHED' && (
              <>
                <Field label="Дата публикации">
                  <input
                    className="input"
                    type="date"
                    aria-label="Дата публикации"
                    value={draft.publishedAt ?? ''}
                    onChange={(event) => setDraft({ ...draft, publishedAt: event.target.value || null })}
                  />
                </Field>
                <div className="row-fields">
                  <Field label="Слов">
                    <input
                      className="input"
                      inputMode="numeric"
                      aria-label="Количество слов"
                      value={String(draft.wordCount)}
                      onChange={(event) =>
                        setDraft({ ...draft, wordCount: Number(event.target.value.replace(/[^\d]/g, '') || 0) })
                      }
                    />
                  </Field>
                  <Field label="Дочитывания, %">
                    <input
                      className="input"
                      inputMode="numeric"
                      aria-label="Дочитываемость"
                      value={String(draft.readRate)}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          readRate: Math.min(100, Number(event.target.value.replace(/[^\d]/g, '') || 0)),
                        })
                      }
                    />
                  </Field>
                </div>
                <Field label="Ссылка">
                  <input
                    className="input"
                    aria-label="Ссылка на пост"
                    value={draft.url}
                    onChange={(event) => setDraft({ ...draft, url: event.target.value })}
                  />
                </Field>
                <Field label="Просмотры (для аналитики)">
                  <input
                    className="input"
                    inputMode="numeric"
                    aria-label="Просмотры"
                    value={String(draft.views)}
                    onChange={(event) =>
                      setDraft({ ...draft, views: Number(event.target.value.replace(/[^\d]/g, '') || 0) })
                    }
                  />
                </Field>
              </>
            )}
            {draftError && <div className="form__error">{draftError}</div>}
            <div className="button-row">
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  repository.deleteBlogPost(draft.id)
                  setDraft(null)
                }}
              >
                Удалить
              </button>
              <button type="submit" className="button button--primary">
                Сохранить
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  )
}
