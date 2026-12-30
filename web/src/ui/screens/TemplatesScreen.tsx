import { useState } from 'react'
import { plusDays, type LocalDate, type ScheduleRule, type TemplateItem } from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, EmptyState, Segmented } from '../components'
import { ScheduleEditor } from '../dialogs/ScheduleEditor'
import { periodLabel, pluralTasks, scheduleSummary } from '../format'
import { Edit, Plus, Trash } from '../icons'

function countItems(items: readonly TemplateItem[]): number {
  return items.reduce((sum, item) => sum + 1 + countItems(item.children), 0)
}

export function TemplatesScreen({
  date,
  today,
  data,
  onDateChange,
  onApply,
  onDelete,
  onAddSchedule,
  onUpdateSchedule,
  onDeleteSchedule,
  onOpenDay,
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  onDateChange: (date: LocalDate) => void
  onApply: (templateId: string) => void
  onDelete: (templateId: string) => void
  onAddSchedule: (rule: ScheduleRule) => void
  onUpdateSchedule: (rule: ScheduleRule) => void
  onDeleteSchedule: (ruleId: string) => void
  onOpenDay?: () => void
}) {
  const [section, setSection] = useState<'TEMPLATES' | 'SCHEDULE'>('TEMPLATES')
  const [editorRule, setEditorRule] = useState<ScheduleRule | null | undefined>(undefined)

  return (
    <div className="screen">
      <header className="screen__header">
        <Segmented
          label="Раздел шаблонов"
          options={[
            ['TEMPLATES', 'Шаблоны'],
            ['SCHEDULE', 'Расписание'],
          ]}
          value={section}
          onChange={setSection}
        />
        {section === 'TEMPLATES' && (
          <>
            <div className="screen__caption">Применить на день</div>
            <DateNav
              label={periodLabel(date, 'DAY', today)}
              onPrevious={() => onDateChange(plusDays(date, -1))}
              onNext={() => onDateChange(plusDays(date, 1))}
            />
          </>
        )}
      </header>

      {section === 'TEMPLATES' ? (
        <div className="list">
          {data.templates.length === 0 ? (
            <EmptyState
              title="Шаблонов пока нет"
              text="Откройте задачу и нажмите «В шаблон»."
              actions={
                onOpenDay
                  ? [{ label: 'Перейти к задачам', onClick: onOpenDay }]
                  : undefined
              }
            />
          ) : (
            data.templates.map((template) => (
              <div className="template-card" key={template.id}>
                <div className="template-card__body">
                  <div className="template-card__name">{template.name}</div>
                  <div className="template-card__meta">{pluralTasks(countItems(template.items))}</div>
                </div>
                <button className="icon-button" aria-label={`Удалить шаблон «${template.name}»`} onClick={() => onDelete(template.id)}>
                  <Trash size={20} />
                </button>
                <button className="button button--primary" onClick={() => onApply(template.id)}>
                  Применить
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <button type="button" className="button button--primary button--wide schedule-add" onClick={() => setEditorRule(null)}>
            <Plus size={18} /> Добавить в расписание
          </button>
          <div className="list">
            {data.schedules.length === 0 ? (
              <EmptyState
                title="Расписания пока нет"
                text="Добавьте повторяющуюся задачу — она будет появляться в нужные дни."
                actions={[{ label: 'Создать расписание', onClick: () => setEditorRule(null) }]}
              />
            ) : (
              data.schedules.map((rule) => (
                <div className="template-card schedule-card" key={rule.id}>
                  <div className="template-card__body">
                    <div className="template-card__name">{rule.title}</div>
                    <div className="template-card__meta">{scheduleSummary(rule)}</div>
                  </div>
                  <label className="switch schedule-card__switch">
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={`Расписание «${rule.title}»`}
                      checked={rule.enabled}
                      onChange={() => onUpdateSchedule({ ...rule, enabled: !rule.enabled })}
                    />
                    <span className="switch__track" aria-hidden="true" />
                  </label>
                  <button
                    className="icon-button"
                    aria-label={`Изменить расписание «${rule.title}»`}
                    onClick={() => setEditorRule(rule)}
                  >
                    <Edit size={19} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Удалить расписание «${rule.title}»`}
                    onClick={() => onDeleteSchedule(rule.id)}
                  >
                    <Trash size={20} />
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {editorRule !== undefined && (
        <ScheduleEditor
          rule={editorRule}
          today={today}
          onClose={() => setEditorRule(undefined)}
          onSave={(rule) => {
            if (editorRule === null) onAddSchedule(rule)
            else onUpdateSchedule(rule)
            setEditorRule(undefined)
          }}
        />
      )}
    </div>
  )
}
