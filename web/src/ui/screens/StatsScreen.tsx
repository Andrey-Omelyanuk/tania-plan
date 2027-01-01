import { useMemo, useState, type ComponentType } from 'react'
import {
  StatisticsEngine,
  dateParts,
  type LocalDate,
  type PeriodStatistics,
  type PeriodType,
  type StatisticsBucket,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, Segmented } from '../components'
import {
  PERIOD_LABEL,
  dayMonth,
  formatMinutes,
  formatPoints,
  monthName,
  periodLabel,
  shiftDate,
  weekdayShort,
} from '../format'
import { FamilyModule } from '../family/FamilyModule'
import { ChevronLeft, EnergyIcon, FamilyIcon, StatsIcon, TrainingIcon } from '../icons'
import { ProgressDiary, type DiaryFields } from './ProgressDiary'
import { TrainingScreen } from './TrainingScreen'

const PERIODS: PeriodType[] = ['WEEK', 'MONTH', 'YEAR']
type ProgressSection = 'DIARY' | 'TRAINING' | 'FAMILY' | 'STATS'

const PROGRESS_SECTIONS: ReadonlyArray<{
  id: ProgressSection
  label: string
  Icon: ComponentType<{ size?: number }>
}> = [
  { id: 'DIARY', label: 'Баланс энергии', Icon: EnergyIcon },
  { id: 'TRAINING', label: 'Тренинг', Icon: TrainingIcon },
  { id: 'FAMILY', label: 'Семья', Icon: FamilyIcon },
  { id: 'STATS', label: 'Статистика', Icon: StatsIcon },
]

export function StatsScreen({
  date,
  today,
  data,
  period,
  onPeriodChange,
  onDateChange,
  onDiaryEntryChange,
  onSaveWorkout,
  onDeleteWorkout,
  onStartWorkoutTraining,
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  period: PeriodType
  onPeriodChange: (period: PeriodType) => void
  onDateChange: (date: LocalDate) => void
  onDiaryEntryChange: (date: LocalDate, entry: DiaryFields) => void
  onSaveWorkout: (workout: PlannerData['workouts'][number]) => void
  onDeleteWorkout: (workoutId: string) => void
  onStartWorkoutTraining: (workout: PlannerData['workouts'][number]) => void
}) {
  const [section, setSection] = useState<ProgressSection | null>(null)
  const dynamics = useMemo(
    () =>
      StatisticsEngine.series({
        tasks: data.tasks,
        entries: data.entries,
        period,
        anchor: date,
      }),
    [data.tasks, data.entries, period, date],
  )
  const stats = dynamics.current

  if (section === null) {
    return (
      <div className="screen progress-screen">
        <div className="progress-tiles" role="group" aria-label="Разделы прогресса">
          {PROGRESS_SECTIONS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="progress-tile"
              data-section={id}
              onClick={() => setSection(id)}
            >
              <span className="progress-tile__icon">
                <Icon size={30} />
              </span>
              <span className="progress-tile__title">{label}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="screen progress-screen">
      <div className="progress-detail-head">
        <button
          type="button"
          className="text-button progress-back"
          aria-label="К разделам прогресса"
          onClick={() => setSection(null)}
        >
          <ChevronLeft size={18} /> Назад
        </button>
      </div>

      {section === 'STATS' && (
        <header className="screen__header">
          <Segmented
            label="Период"
            options={PERIODS.map((p) => [p, PERIOD_LABEL[p]] as const)}
            value={period}
            onChange={onPeriodChange}
          />
          <DateNav
            label={periodLabel(date, period, today)}
            onPrevious={() => onDateChange(shiftDate(date, period, -1))}
            onNext={() => onDateChange(shiftDate(date, period, 1))}
          />
        </header>
      )}

      {section === 'DIARY' && (
        <ProgressDiary entries={data.diaryEntries} today={today} onEntryChange={onDiaryEntryChange} />
      )}
      {section === 'TRAINING' && (
        <TrainingScreen
          workouts={data.workouts}
          onSaveWorkout={onSaveWorkout}
          onDeleteWorkout={onDeleteWorkout}
          onStartWorkoutTraining={onStartWorkoutTraining}
        />
      )}
      {section === 'FAMILY' && <FamilyModule />}
      {section === 'STATS' && (
        <div className="stats-dynamics">
          <div className="stats-headline" data-testid="stats">
            <span>
              <b>Баллы</b>
              {formatPoints(stats.points)}
            </span>
            <span>
              <b>Выполнено</b>
              {stats.completedTasks}/{stats.totalTasks}
            </span>
            <span>
              <b>План</b>
              {formatMinutes(stats.plannedMinutes)}
            </span>
            <span>
              <b>Факт</b>
              {formatMinutes(stats.actualMinutes)}
            </span>
          </div>

          <PlanFactChart buckets={dynamics.buckets} period={period} />
          <div className="stats-charts-row">
            <PointsTrendChart buckets={dynamics.buckets} period={period} />
            <CompletionSeriesChart buckets={dynamics.buckets} period={period} />
          </div>
          <PeriodComparison current={stats} previous={dynamics.previous} period={period} />

          <details className="stats-help">
            <summary>
              <span className="stats-help__mark" aria-hidden="true">
                ?
              </span>
              Что означают показатели
            </summary>
            <div className="panel stats-explainer" data-testid="stats-explainer">
              <p>
                <strong>Баллы</strong> — время по задаче, умноженное на важность: важная задача даёт ×2,
                обычная и ЗОЖ — ×1, неважная — ×0,5.
              </p>
              <p>
                <strong>Выполнено</strong> — сколько листовых задач периода отмечено выполненными из всех
                задач этого периода.
              </p>
              <p>
                <strong>План</strong> — суммарная длительность задач, запланированных на период.
              </p>
              <p>
                <strong>Факт</strong> — время, реально записанное трекингом или вручную за период. Задачи с
                отметкой «не выполнена» в баллы и факт не входят.
              </p>
              <p>
                <strong>Сравнение периодов</strong> — разница с предыдущей неделей, месяцем или годом.
              </p>
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

function bucketLabel(bucket: StatisticsBucket, period: PeriodType): string {
  if (period === 'YEAR') return monthName(bucket.date).slice(0, 3)
  return String(dateParts(bucket.date).day)
}

function bucketTitle(bucket: StatisticsBucket, period: PeriodType): string {
  if (period === 'YEAR') return `${monthName(bucket.date)} ${dateParts(bucket.date).year}`
  return `${dayMonth(bucket.date)}, ${weekdayShort(bucket.date)}`
}

function shouldShowLabel(index: number, total: number, period: PeriodType): boolean {
  if (period !== 'MONTH') return true
  return index === 0 || index === total - 1 || (index + 1) % 5 === 0
}

function PlanFactChart({ buckets, period }: { buckets: readonly StatisticsBucket[]; period: PeriodType }) {
  const [selected, setSelected] = useState<number | null>(null)
  const max = Math.max(1, ...buckets.map((bucket) => Math.max(bucket.plannedMinutes, bucket.actualMinutes)))
  const active = selected === null ? null : buckets[selected] ?? null

  return (
    <section className="panel dynamics-panel" aria-label="График план и факт">
      <div className="panel__title">План и факт по {period === 'YEAR' ? 'месяцам' : 'дням'}</div>
      <div className="chart-legend">
        <span>
          <i className="chart-swatch chart-swatch--plan" /> План
        </span>
        <span>
          <i className="chart-swatch chart-swatch--fact" /> Факт
        </span>
      </div>
      {active && (
        <div className="chart-tooltip" role="status">
          {bucketTitle(active, period)}: план {formatMinutes(active.plannedMinutes)}, факт{' '}
          {formatMinutes(active.actualMinutes)}
        </div>
      )}
      <div className="chart-bars" role="group" aria-label="Столбцы план и факт">
        {buckets.map((bucket, index) => {
          const label = `${bucketTitle(bucket, period)}: план ${formatMinutes(bucket.plannedMinutes)}, факт ${formatMinutes(bucket.actualMinutes)}`
          return (
            <button
              key={bucket.date}
              type="button"
              className={selected === index ? 'chart-bucket is-selected' : 'chart-bucket'}
              aria-label={label}
              title={label}
              onClick={() => setSelected(selected === index ? null : index)}
            >
              <span className="chart-bucket__bars">
                <span
                  className="chart-bar chart-bar--plan"
                  style={{ height: `${bucket.plannedMinutes > 0 ? Math.max(4, (bucket.plannedMinutes / max) * 100) : 0}%` }}
                />
                <span
                  className="chart-bar chart-bar--fact"
                  style={{ height: `${bucket.actualMinutes > 0 ? Math.max(4, (bucket.actualMinutes / max) * 100) : 0}%` }}
                />
              </span>
              <span className="chart-bucket__label">
                {shouldShowLabel(index, buckets.length, period) ? bucketLabel(bucket, period) : ''}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function PointsTrendChart({ buckets, period }: { buckets: readonly StatisticsBucket[]; period: PeriodType }) {
  const [selected, setSelected] = useState<number | null>(null)
  const max = Math.max(1, ...buckets.map((bucket) => bucket.points))
  const active = selected === null ? null : buckets[selected] ?? null

  return (
    <section className="panel dynamics-panel" aria-label="Тренд баллов">
      <div className="panel__title">Тренд баллов</div>
      <div className="chart-legend">
        <span>
          <i className="chart-swatch chart-swatch--points" /> Баллы
        </span>
      </div>
      {active && (
        <div className="chart-tooltip" role="status">
          {bucketTitle(active, period)}: {formatPoints(active.points)} баллов
        </div>
      )}
      <div className="chart-bars" role="group" aria-label="Столбцы баллов">
        {buckets.map((bucket, index) => {
          const label = `${bucketTitle(bucket, period)}: ${formatPoints(bucket.points)} баллов`
          return (
            <button
              key={bucket.date}
              type="button"
              className={selected === index ? 'chart-bucket is-selected' : 'chart-bucket'}
              aria-label={label}
              title={label}
              onClick={() => setSelected(selected === index ? null : index)}
            >
              <span className="chart-bucket__bars">
                <span
                  className="chart-bar chart-bar--points"
                  style={{ height: `${bucket.points > 0 ? Math.max(4, (bucket.points / max) * 100) : 0}%` }}
                />
              </span>
              <span className="chart-bucket__label">
                {shouldShowLabel(index, buckets.length, period) ? bucketLabel(bucket, period) : ''}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function CompletionSeriesChart({
  buckets,
  period,
}: {
  buckets: readonly StatisticsBucket[]
  period: PeriodType
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const active = selected === null ? null : buckets[selected] ?? null
  let streak = 0
  for (let index = buckets.length - 1; index >= 0; index -= 1) {
    const bucket = buckets[index]!
    if (bucket.completedTasks > 0) streak += 1
    else break
  }

  return (
    <section className="panel dynamics-panel" aria-label="Серия выполнения">
      <div className="panel__title">Серия выполнения</div>
      <div className="chart-legend">
        <span>
          <i className="chart-swatch chart-swatch--done" /> Выполнено, %
        </span>
      </div>
      {active && (
        <div className="chart-tooltip" role="status">
          {bucketTitle(active, period)}: выполнено {active.completedTasks} из {active.totalTasks}
        </div>
      )}
      <div className="chart-bars" role="group" aria-label="Столбцы выполнения">
        {buckets.map((bucket, index) => {
          const percent =
            bucket.totalTasks === 0
              ? 0
              : Math.round((bucket.completedTasks / bucket.totalTasks) * 100)
          const label = `${bucketTitle(bucket, period)}: выполнено ${bucket.completedTasks} из ${bucket.totalTasks} (${percent}%)`
          return (
            <button
              key={bucket.date}
              type="button"
              className={selected === index ? 'chart-bucket is-selected' : 'chart-bucket'}
              aria-label={label}
              title={label}
              onClick={() => setSelected(selected === index ? null : index)}
            >
              <span className="chart-bucket__bars">
                <span
                  className="chart-bar chart-bar--done"
                  style={{ height: `${percent > 0 ? Math.max(4, percent) : 0}%` }}
                />
              </span>
              <span className="chart-bucket__label">
                {shouldShowLabel(index, buckets.length, period) ? bucketLabel(bucket, period) : ''}
              </span>
            </button>
          )
        })}
      </div>
      <div className="panel__text">
        {streak > 0 ? `Серия: ${streak} ${period === 'YEAR' ? 'мес.' : 'дн.'} с выполненными задачами` : 'Серия появится после выполненных задач'}
      </div>
    </section>
  )
}

function PeriodComparison({
  current,
  previous,
  period,
}: {
  current: PeriodStatistics
  previous: PeriodStatistics
  period: PeriodType
}) {
  const rows: Array<{
    label: string
    current: number
    previous: number
    format: (value: number) => string
  }> = [
    { label: 'Баллы', current: current.points, previous: previous.points, format: formatPoints },
    { label: 'Факт', current: current.actualMinutes, previous: previous.actualMinutes, format: formatMinutes },
    { label: 'План', current: current.plannedMinutes, previous: previous.plannedMinutes, format: formatMinutes },
    {
      label: 'Выполнено',
      current: current.completedTasks,
      previous: previous.completedTasks,
      format: (value) => `${value} из ${current.totalTasks}`,
    },
  ]
  const previousLabel =
    period === 'WEEK' ? 'прошлая неделя' : period === 'MONTH' ? 'прошлый месяц' : 'прошлый год'

  return (
    <section className="panel dynamics-panel" aria-label="Сравнение периодов">
      <div className="panel__title">Сравнение с предыдущим периодом</div>
      <div className="compare-table" role="table" aria-label="Текущий и предыдущий период">
        <div className="compare-row compare-row--head" role="row">
          <span role="columnheader">Показатель</span>
          <span role="columnheader">Сейчас</span>
          <span role="columnheader">{previousLabel}</span>
          <span role="columnheader">Разница</span>
        </div>
        {rows.map((row) => {
          const diff = row.current - row.previous
          const percent =
            row.previous === 0 ? null : Math.round((diff / row.previous) * 100)
          const delta =
            diff === 0
              ? '0'
              : `${diff > 0 ? '+' : '−'}${row.format(Math.abs(diff))}${percent === null ? '' : ` (${percent > 0 ? '+' : ''}${percent}%)`}`
          return (
            <div className="compare-row" role="row" key={row.label}>
              <span role="cell">{row.label}</span>
              <span role="cell">{row.format(row.current)}</span>
              <span role="cell">{row.format(row.previous)}</span>
              <span role="cell" className={diff > 0 ? 'compare-delta is-up' : diff < 0 ? 'compare-delta is-down' : 'compare-delta'}>
                {delta}
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
