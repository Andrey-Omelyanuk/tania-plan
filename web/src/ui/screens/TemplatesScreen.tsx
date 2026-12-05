import { plusDays, type LocalDate, type TemplateItem } from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, EmptyState } from '../components'
import { periodLabel, pluralTasks } from '../format'
import { Trash } from '../icons'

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
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  onDateChange: (date: LocalDate) => void
  onApply: (templateId: string) => void
  onDelete: (templateId: string) => void
}) {
  return (
    <div className="screen">
      <header className="screen__header">
        <div className="screen__caption">Применить на день</div>
        <DateNav
          label={periodLabel(date, 'DAY', today)}
          onPrevious={() => onDateChange(plusDays(date, -1))}
          onNext={() => onDateChange(plusDays(date, 1))}
        />
      </header>
      <div className="list">
        {data.templates.length === 0 ? (
          <EmptyState title="Шаблонов пока нет" text="Откройте задачу и нажмите «В шаблон»." />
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
    </div>
  )
}
