import { localDate, plusDays, dateParts, type LocalDate } from './dates'
import { Periods, inRange, type DateRange } from './periods'

export type BlogPostStatus = 'IDEA' | 'MONTAGE' | 'PUBLISHED'
export const BLOG_POST_STATUSES: readonly BlogPostStatus[] = ['IDEA', 'MONTAGE', 'PUBLISHED']
export const BLOG_STATUS_LABEL: Record<BlogPostStatus, string> = {
  IDEA: 'Идея',
  MONTAGE: 'Монтаж',
  PUBLISHED: 'Опубликовано',
}

export type BlogGoalPeriod = 'WEEK' | 'MONTH'
export const BLOG_GOAL_PERIODS: readonly BlogGoalPeriod[] = ['WEEK', 'MONTH']
export const BLOG_GOAL_LABEL: Record<BlogGoalPeriod, string> = {
  WEEK: 'в неделю',
  MONTH: 'в месяц',
}

export interface BlogChecklistItem {
  readonly id: string
  readonly title: string
  readonly done: boolean
  /** Task created in the day planner when the item is checked. */
  readonly taskId?: string
}

export interface BlogPost {
  readonly id: string
  readonly title: string
  readonly status: BlogPostStatus
  readonly tags: string[]
  readonly deadline: LocalDate | null
  readonly publishedAt: LocalDate | null
  readonly wordCount: number
  readonly url: string
  /** Optional analytics; zero means the post has no analytics yet. */
  readonly views: number
  readonly readRate: number
  readonly checklist: BlogChecklistItem[]
}

export interface BlogGoal {
  readonly id: string
  readonly period: BlogGoalPeriod
  readonly target: number
}

export function newBlogPost(id: string, fields: Partial<Omit<BlogPost, 'id'>> = {}): BlogPost {
  return {
    id,
    title: '',
    status: 'IDEA',
    tags: [],
    deadline: null,
    publishedAt: null,
    wordCount: 0,
    url: '',
    views: 0,
    readRate: 0,
    checklist: [],
    ...fields,
  }
}

export type DeadlineState = 'overdue' | 'soon' | 'ok'

function weekRange(anchor: LocalDate): DateRange {
  return Periods.range('WEEK', anchor)
}

export interface BlogSummary {
  readonly weekPublished: number
  readonly weekTarget: number
  readonly monthPublished: number
  readonly monthTarget: number
  readonly inWork: number
  readonly backlog: number
  readonly nextPost: BlogPost | null
  readonly nextDeadline: LocalDate | null
  readonly rhythm: readonly WeeklyRhythmCell[]
}

export interface WeeklyRhythmCell {
  readonly weekStart: LocalDate
  readonly weekEnd: LocalDate
  readonly count: number
  readonly days: boolean[]
}

export interface MonthlyTotal {
  readonly monthStart: LocalDate
  readonly posts: number
  readonly words: number
  readonly cumulativePosts: number
  readonly cumulativeWords: number
}

export const BlogEngine = {
  deadlineState(post: Pick<BlogPost, 'deadline' | 'status'>, today: LocalDate): DeadlineState | null {
    if (post.status === 'PUBLISHED' || post.deadline === null) return null
    if (post.deadline < today) return 'overdue'
    if (post.deadline <= plusDays(today, 3)) return 'soon'
    return 'ok'
  },

  goalFor(goals: readonly BlogGoal[], period: BlogGoalPeriod): BlogGoal | null {
    // Later goals replace earlier ones so a changed goal wins.
    return [...goals].reverse().find((goal) => goal.period === period) ?? null
  },

  targetFor(goals: readonly BlogGoal[], period: BlogGoalPeriod): number {
    return BlogEngine.goalFor(goals, period)?.target ?? 0
  },

  publishedInPeriod(posts: readonly BlogPost[], period: 'WEEK' | 'MONTH', anchor: LocalDate): number {
    const range = Periods.range(period, anchor)
    return posts.filter((post) => post.status === 'PUBLISHED' && inRange(range, post.publishedAt)).length
  },

  rhythm(posts: readonly BlogPost[], today: LocalDate, weeks = 8): WeeklyRhythmCell[] {
    const cells: WeeklyRhythmCell[] = []
    for (let offset = weeks - 1; offset >= 0; offset -= 1) {
      const anchor = plusDays(today, -offset * 7)
      const range = weekRange(anchor)
      const days: boolean[] = []
      for (let day = 0; day < 7; day += 1) {
        const date = plusDays(range.start, day)
        days.push(
          posts.some((post) => post.status === 'PUBLISHED' && post.publishedAt === date),
        )
      }
      cells.push({
        weekStart: range.start,
        weekEnd: range.endInclusive,
        count: posts.filter((post) => post.status === 'PUBLISHED' && inRange(range, post.publishedAt)).length,
        days,
      })
    }
    return cells
  },

  summary(args: {
    posts: readonly BlogPost[]
    goals: readonly BlogGoal[]
    today: LocalDate
  }): BlogSummary {
    const { posts, goals, today } = args
    const weekPublished = BlogEngine.publishedInPeriod(posts, 'WEEK', today)
    const monthPublished = BlogEngine.publishedInPeriod(posts, 'MONTH', today)
    const planned = posts
      .filter((post) => post.status !== 'PUBLISHED' && post.deadline !== null)
      .sort((a, b) => {
        const first = a.deadline!
        const second = b.deadline!
        const firstPast = first < today ? 1 : 0
        const secondPast = second < today ? 1 : 0
        if (firstPast !== secondPast) return firstPast - secondPast
        return first.localeCompare(second)
      })
    return {
      weekPublished,
      weekTarget: BlogEngine.targetFor(goals, 'WEEK'),
      monthPublished,
      monthTarget: BlogEngine.targetFor(goals, 'MONTH'),
      inWork: posts.filter((post) => post.status === 'MONTAGE').length,
      backlog: posts.filter((post) => post.status === 'IDEA').length,
      nextPost: planned[0] ?? null,
      nextDeadline: planned[0]?.deadline ?? null,
      rhythm: BlogEngine.rhythm(posts, today, 6),
    }
  },

  monthlyTotals(posts: readonly BlogPost[], today: LocalDate, months = 6): MonthlyTotal[] {
    const firstMonth = localDate(dateParts(today).year, dateParts(today).month, 1)
    const result: MonthlyTotal[] = []
    for (let offset = months - 1; offset >= 0; offset -= 1) {
      const { year, month } = dateParts(firstMonth)
      const monthStart = localDate(year, month - offset, 1)
      const range = Periods.range('MONTH', monthStart)
      const published = posts.filter(
        (post) => post.status === 'PUBLISHED' && inRange(range, post.publishedAt),
      )
      // Cumulative values include older posts, so the curve shows total growth rather than a spike.
      const upTo = posts.filter(
        (post) =>
          post.status === 'PUBLISHED' &&
          post.publishedAt !== null &&
          post.publishedAt <= range.endInclusive,
      )
      result.push({
        monthStart,
        posts: published.length,
        words: published.reduce((sum, post) => sum + post.wordCount, 0),
        cumulativePosts: upTo.length,
        cumulativeWords: upTo.reduce((sum, post) => sum + post.wordCount, 0),
      })
    }
    return result
  },

  backlog(posts: readonly BlogPost[]): BlogPost[] {
    return posts.filter((post) => post.status === 'IDEA')
  },

  publishedByDate(posts: readonly BlogPost[], from: LocalDate, to: LocalDate): BlogPost[] {
    return posts.filter(
      (post) =>
        post.status === 'PUBLISHED' &&
        post.publishedAt !== null &&
        post.publishedAt >= from &&
        post.publishedAt <= to,
    )
  },

  plannedByDate(posts: readonly BlogPost[], from: LocalDate, to: LocalDate): BlogPost[] {
    return posts.filter(
      (post) =>
        post.status !== 'PUBLISHED' &&
        post.deadline !== null &&
        post.deadline >= from &&
        post.deadline <= to,
    )
  },

  hasAnalytics(posts: readonly BlogPost[]): boolean {
    return posts.some((post) => post.views > 0 || post.readRate > 0)
  },

  analyticsSeries(posts: readonly BlogPost[]): { date: LocalDate; views: number; readRate: number }[] {
    return posts
      .filter((post) => post.status === 'PUBLISHED' && post.publishedAt !== null)
      .sort((a, b) => (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''))
      .slice(-12)
      .map((post) => ({
        date: post.publishedAt!,
        views: post.views,
        readRate: post.readRate,
      }))
  },
}
