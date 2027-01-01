import { describe, expect, test } from 'vitest'
import { BlogEngine, localDate, newBlogPost, type BlogGoal, type BlogPost } from './index'

const today = localDate(2026, 11, 9) // Monday

function post(fields: Partial<BlogPost> & Pick<BlogPost, 'id' | 'title'>): BlogPost {
  return newBlogPost(fields.id, fields)
}

describe('BlogEngine', () => {
  const posts: BlogPost[] = [
    post({ id: 'p1', title: 'Вышел вчера', status: 'PUBLISHED', publishedAt: localDate(2026, 11, 8), wordCount: 1000 }),
    post({ id: 'p2', title: 'Вышел на этой неделе', status: 'PUBLISHED', publishedAt: localDate(2026, 11, 9), wordCount: 500 }),
    post({ id: 'p3', title: 'Прошлый месяц', status: 'PUBLISHED', publishedAt: localDate(2026, 10, 20), wordCount: 800 }),
    post({ id: 'p4', title: 'На монтаже', status: 'MONTAGE', deadline: localDate(2026, 11, 10) }),
    post({ id: 'p5', title: 'Монтаж', status: 'MONTAGE', deadline: localDate(2026, 11, 20) }),
    post({ id: 'p6', title: 'Идея', status: 'IDEA', deadline: localDate(2026, 11, 9) }),
  ]

  test('цель блога считается за неделю и месяц', () => {
    const goals: BlogGoal[] = [
      { id: 'g1', period: 'WEEK', target: 2 },
      { id: 'g2', period: 'MONTH', target: 8 },
    ]
    const summary = BlogEngine.summary({ posts, goals, today })

    expect(summary.weekPublished).toBe(1)
    expect(summary.weekTarget).toBe(2)
    expect(summary.monthPublished).toBe(2)
    expect(summary.monthTarget).toBe(8)
    expect(BlogEngine.targetFor(goals, 'MONTH')).toBe(8)
  })

  test('ритм публикаций считается по неделям', () => {
    const rhythm = BlogEngine.rhythm(posts, today, 4)

    expect(rhythm).toHaveLength(4)
    expect(rhythm.at(-1)!.count).toBe(1)
    expect(rhythm.at(-1)!.days.filter(Boolean)).toHaveLength(1)
    expect(rhythm.reduce((sum, cell) => sum + cell.count, 0)).toBe(3)
  })

  test('heatmap показывает недели с публикациями', () => {
    const heatmap = BlogEngine.rhythm(posts, today, 12)

    expect(heatmap).toHaveLength(12)
    expect(heatmap.filter((week) => week.count > 0)).toHaveLength(3)
  })

  test('ближайшая публикация выбирается по дедлайну', () => {
    const summary = BlogEngine.summary({ posts, goals: [], today })

    expect(summary.nextPost?.id).toBe('p6')
    expect(summary.nextDeadline).toBe(localDate(2026, 11, 9))
    expect(summary.inWork).toBe(2)
    expect(summary.backlog).toBe(1)
  })

  test('накопительный график суммирует посты и слова по месяцам', () => {
    const totals = BlogEngine.monthlyTotals(posts, today, 3)

    expect(totals).toHaveLength(3)
    expect(totals.at(-1)!.monthStart).toBe(localDate(2026, 11, 1))
    expect(totals.at(-1)!.posts).toBe(2)
    expect(totals.at(-1)!.words).toBe(1500)
    expect(totals.at(-1)!.cumulativePosts).toBe(3)
    expect(totals.at(-1)!.cumulativeWords).toBe(2300)
  })

  test('дедлайн поста подсвечивается как просроченный или скорый', () => {
    expect(BlogEngine.deadlineState({ deadline: localDate(2026, 11, 8), status: 'MONTAGE' }, today)).toBe('overdue')
    expect(BlogEngine.deadlineState({ deadline: localDate(2026, 11, 11), status: 'MONTAGE' }, today)).toBe('soon')
    expect(BlogEngine.deadlineState({ deadline: localDate(2026, 11, 25), status: 'MONTAGE' }, today)).toBe('ok')
    expect(BlogEngine.deadlineState({ deadline: localDate(2026, 11, 8), status: 'PUBLISHED' }, today)).toBeNull()
  })

  test('аналитика блога считается только при наличии просмотров', () => {
    expect(BlogEngine.hasAnalytics(posts)).toBe(false)
    const withViews = posts.map((item) =>
      item.id === 'p1' ? { ...item, views: 500, readRate: 60 } : item,
    )
    expect(BlogEngine.hasAnalytics(withViews)).toBe(true)
    expect(BlogEngine.analyticsSeries(withViews)).toEqual([
      { date: localDate(2026, 10, 20), views: 0, readRate: 0 },
      { date: localDate(2026, 11, 8), views: 500, readRate: 60 },
      { date: localDate(2026, 11, 9), views: 0, readRate: 0 },
    ])
  })
})
