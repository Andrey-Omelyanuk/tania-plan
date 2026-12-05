import { useMemo } from 'react'
import {
  HORIZONS,
  Periods,
  PointsEngine,
  ProgressCalculator,
  horizonToPeriodType,
  type Horizon,
  type LocalDate,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, EmptyState, Segmented, TaskRow } from '../components'
import { HORIZON_LABEL, periodLabel, shiftDate } from '../format'

export function PeriodsScreen({
  date,
  today,
  data,
  horizon,
  onHorizonChange,
  onDateChange,
  onTaskClick,
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  horizon: Horizon
  onHorizonChange: (horizon: Horizon) => void
  onDateChange: (date: LocalDate) => void
  onTaskClick: (taskId: string) => void
}) {
  const period = horizonToPeriodType(horizon)
  const tasks = useMemo(() => Periods.tasksForHorizon(data.tasks, horizon, date), [data.tasks, horizon, date])
  const progress = useMemo(
    () =>
      new ProgressCalculator(data.tasks, data.settings.progressMode, (id) =>
        PointsEngine.actualMinutes(data.entries, id),
      ),
    [data.tasks, data.entries, data.settings.progressMode],
  )

  return (
    <div className="screen">
      <header className="screen__header">
        <Segmented
          label="Горизонт"
          options={HORIZONS.map((h) => [h, HORIZON_LABEL[h]] as const)}
          value={horizon}
          onChange={onHorizonChange}
        />
        <DateNav
          label={periodLabel(date, period, today)}
          onPrevious={() => onDateChange(shiftDate(date, period, -1))}
          onNext={() => onDateChange(shiftDate(date, period, 1))}
        />
      </header>
      <div className="list">
        {tasks.length === 0 ? (
          <EmptyState
            title="Задач на этот период нет"
            text={`Добавьте задачу с горизонтом «${HORIZON_LABEL[horizon]}».`}
          />
        ) : (
          tasks.map((task) => (
            <TaskRow key={task.id} task={task} progress={progress.percent(task.id)} onClick={() => onTaskClick(task.id)} />
          ))
        )}
      </div>
    </div>
  )
}
