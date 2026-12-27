import { useMemo, useState } from 'react'
import {
  PointsEngine,
  ProgressCalculator,
  TaskTree,
  TrackingEngine,
  formatMinuteOfDay,
  isActive,
  type Task,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { ImportanceDot, ProgressBar, QuickAdd, Sheet, TaskMarks } from '../components'
import { HORIZON_LABEL, IMPORTANCE_LABEL, formatMinutes, fullDate } from '../format'
import { Check, ChevronRight, Copy, Edit, Play, Stop, Subtask, Trash } from '../icons'
import { timeZone } from '../PlannerContext'
import { ConfirmDialog } from './ConfirmDialog'

export function TaskDetailSheet({
  task,
  data,
  now,
  onClose,
  onOpenTask,
  onStartTracking,
  onStopTracking,
  onComplete,
  onMarkNotDone,
  onAddSubtask,
  onEdit,
  onSaveTemplate,
  onDelete,
}: {
  task: Task
  data: PlannerData
  now: number
  onClose: () => void
  onOpenTask: (taskId: string) => void
  onStartTracking: () => void
  onStopTracking: (sessionId: string) => void
  onComplete: () => void
  onMarkNotDone: () => void
  onAddSubtask: (title: string) => void
  onEdit: () => void
  onSaveTemplate: () => void
  onDelete: () => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [addingSubtask, setAddingSubtask] = useState(false)
  const tree = useMemo(() => new TaskTree(data.tasks), [data.tasks])
  const progress = useMemo(
    () =>
      new ProgressCalculator(data.tasks, data.settings.progressMode, (id) =>
        PointsEngine.actualMinutes(data.entries, id),
      ),
    [data.tasks, data.entries, data.settings.progressMode],
  )
  const children = tree.childrenOf(task.id)
  const isParent = children.length > 0
  const session = data.sessions.find((s) => s.taskId === task.id && isActive(s))
  const percent = progress.percent(task.id)
  const actual = PointsEngine.actualMinutes(data.entries, task.id)
  const open = !task.completed && !task.notDone

  return (
    <Sheet open title={task.title} onClose={onClose}>
      <div className="detail__badges">
        <span className={`badge badge--${task.importance.toLowerCase()}`}>
          <ImportanceDot importance={task.importance} />
          {IMPORTANCE_LABEL[task.importance]}
        </span>
        <span className="badge">{HORIZON_LABEL[task.horizon]}</span>
        <TaskMarks task={task} />
      </div>

      {session ? (
        <div className="tracking">
          <div className="tracking__time" data-testid="tracking-elapsed">
            <span className="pulse" aria-hidden="true" />
            Идёт трекинг: {TrackingEngine.elapsedMinutes(session, now)} мин
            {(() => {
              const overtime = TrackingEngine.overtimeMinutes(session, task, now, timeZone)
              return overtime > 0 ? <span className="tracking__overtime"> · переработка {overtime} мин</span> : null
            })()}
          </div>
          <button className="button button--primary button--wide" onClick={() => onStopTracking(session.id)}>
            <Stop size={18} /> Остановить трекинг
          </button>
        </div>
      ) : (
        open && (
          <button className="button button--primary button--wide" onClick={onStartTracking}>
            <Play size={18} /> Начать трекинг
          </button>
        )
      )}

      {open && !isParent && (
        <div className="button-row">
          <button className="button button--success" onClick={onComplete}>
            <Check size={18} /> Выполнено
          </button>
          <button className="button" onClick={onMarkNotDone}>
            Не выполнена
          </button>
        </div>
      )}

      <div className="detail__actions">
        <button className="text-button" onClick={onEdit}>
          <Edit size={18} /> Изменить
        </button>
        <button className="text-button" onClick={() => setAddingSubtask((open) => !open)}>
          <Subtask size={18} /> Подзадача
        </button>
        <button className="text-button" onClick={onSaveTemplate}>
          <Copy size={18} /> В шаблон
        </button>
        <button className="text-button text-button--danger" onClick={() => setConfirmDelete(true)}>
          <Trash size={18} /> Удалить
        </button>
      </div>

      {addingSubtask && (
        <QuickAdd
          label="Новая подзадача"
          placeholder="Название подзадачи"
          submitLabel="Добавить подзадачу"
          onAdd={onAddSubtask}
        />
      )}

      {isParent && (
        <section className="subtasks">
          <div className="section-title">Подзадачи</div>
          <SubtaskList parentId={task.id} depth={0} tree={tree} percentOf={(id) => progress.percent(id)} onOpenTask={onOpenTask} />
        </section>
      )}

      <details className="detail__more">
        <summary>
          <span>Подробнее</span>
          <ChevronRight size={18} />
        </summary>
        <div className="detail__more-body">
          <dl className="detail__facts">
            <div>
              <dt>Срок</dt>
              <dd>{task.dueDate ? fullDate(task.dueDate) : '—'}</dd>
            </div>
            <div>
              <dt>В плане</dt>
              <dd>
                {task.startMinute === null || task.scheduledDate === null
                  ? '—'
                  : `${formatMinuteOfDay(task.startMinute)}–${formatMinuteOfDay(task.startMinute + task.durationMinutes)}`}
              </dd>
            </div>
            <div>
              <dt>План</dt>
              <dd data-testid="planned">{formatMinutes(task.durationMinutes)}</dd>
            </div>
            <div>
              <dt>Факт</dt>
              <dd data-testid="actual">{formatMinutes(actual)}</dd>
            </div>
          </dl>

          <div className="detail__progress">
            <ProgressBar percent={percent} label="Выполнение" />
            <span>{percent}%</span>
          </div>
        </div>
      </details>

      <ConfirmDialog
        open={confirmDelete}
        title="Удалить задачу?"
        text="Задача и все её подзадачи будут удалены вместе с отработанным временем."
        confirmText="Удалить"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          onDelete()
        }}
      />
    </Sheet>
  )
}

function SubtaskList({
  parentId,
  depth,
  tree,
  percentOf,
  onOpenTask,
}: {
  parentId: string
  depth: number
  tree: TaskTree
  percentOf: (taskId: string) => number
  onOpenTask: (taskId: string) => void
}) {
  return (
    <>
      {tree.childrenOf(parentId).map((child) => (
        <div key={child.id}>
          <button className="subtask" style={{ paddingLeft: 8 + depth * 18 }} onClick={() => onOpenTask(child.id)}>
            <span className={child.completed ? 'subtask__check is-done' : 'subtask__check'} aria-hidden="true">
              {child.completed && <Check size={14} />}
            </span>
            <span className={child.completed || child.notDone ? 'subtask__title is-done' : 'subtask__title'}>
              {child.title}
            </span>
            <span className="subtask__percent">{child.notDone ? 'не выполнена' : `${percentOf(child.id)}%`}</span>
          </button>
          <SubtaskList parentId={child.id} depth={depth + 1} tree={tree} percentOf={percentOf} onOpenTask={onOpenTask} />
        </div>
      ))}
    </>
  )
}
