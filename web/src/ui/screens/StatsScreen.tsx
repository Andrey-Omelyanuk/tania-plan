import { useMemo, useState } from 'react'
import { StatisticsEngine, type LocalDate, type PeriodType } from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, EmptyState, ProgressBar, Segmented, StatCard } from '../components'
import { PERIOD_LABEL, formatMinutes, formatPoints, periodLabel, shiftDate } from '../format'
import { ProgressDiary, type DiaryFields } from './ProgressDiary'
import { TrainingScreen } from './TrainingScreen'

const PERIODS: PeriodType[] = ['DAY', 'WEEK', 'MONTH', 'YEAR']
type ModeSection = 'DIARY' | 'TRAINING' | 'FAMILY' | 'STATS'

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
  const [section, setSection] = useState<ModeSection>('DIARY')
  const stats = useMemo(
    () => StatisticsEngine.forPeriod({ tasks: data.tasks, entries: data.entries, period, anchor: date }),
    [data.tasks, data.entries, period, date],
  )
  const ratio = stats.plannedMinutes <= 0 ? 0 : Math.min(Math.round((100 * stats.actualMinutes) / stats.plannedMinutes), 100)

  return (
    <div className="screen">
      <header className="screen__header">
        <div className="mode-tabs">
          <Segmented
            label="Раздел режима"
            options={[
              ['DIARY', 'Дневник прогресса'],
              ['TRAINING', 'Тренинг'],
              ['FAMILY', 'Семейное'],
              ['STATS', 'Статистика'],
            ]}
            value={section}
            onChange={setSection}
          />
        </div>
        {section === 'STATS' && (
          <>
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
          </>
        )}
      </header>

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
      {section === 'FAMILY' && (
        <EmptyState title="Семейное" text="Здесь появится семейный раздел." />
      )}
      {section === 'STATS' && (
        <>
          <div className="stats" data-testid="stats">
            <StatCard title="Баллы" value={formatPoints(stats.points)} accent />
            <StatCard title="Выполнено" value={`${stats.completedTasks}/${stats.totalTasks}`} />
            <StatCard title="План" value={formatMinutes(stats.plannedMinutes)} />
            <StatCard title="Факт" value={formatMinutes(stats.actualMinutes)} />
          </div>
          <section className="panel">
            <div className="panel__title">План и факт</div>
            <ProgressBar percent={ratio} label="Факт от плана" />
            <div className="panel__text">
              Факт {formatMinutes(stats.actualMinutes)} из плана {formatMinutes(stats.plannedMinutes)}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
