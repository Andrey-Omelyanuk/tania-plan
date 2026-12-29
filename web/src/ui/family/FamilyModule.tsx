import { useState } from 'react'
import { dateOf } from '../../domain'
import { timeZone, useNow } from '../PlannerContext'
import { ChevronLeft } from '../icons'
import { BudgetPanel } from './BudgetPanel'
import { ChoresPanel } from './ChoresPanel'
import { EventsPanel } from './EventsPanel'
import { HealthPanel } from './HealthPanel'
import { RelationshipsPanel } from './RelationshipsPanel'

export type FamilyTab = 'BUDGET' | 'HEALTH' | 'RELATIONSHIPS' | 'CHORES' | 'EVENTS'

const TABS: ReadonlyArray<readonly [FamilyTab, string]> = [
  ['BUDGET', 'Бюджет'],
  ['HEALTH', 'Здоровье и питомцы'],
  ['RELATIONSHIPS', 'Отношения'],
  ['CHORES', 'Быт'],
  ['EVENTS', 'События'],
]

export function FamilyModule({
  onBack,
  initialTab = 'BUDGET',
}: {
  onBack?: () => void
  initialTab?: FamilyTab
}) {
  const now = useNow()
  const today = dateOf(now, timeZone)
  const [tab, setTab] = useState<FamilyTab>(initialTab)
  const [search, setSearch] = useState('')

  return (
    <div className="module-page family-module">
      <div className="module-head">
        {onBack && (
          <button type="button" className="text-button module-back" onClick={onBack}>
            <ChevronLeft size={18} /> Назад
          </button>
        )}
        <h1 className="module-title">Семья</h1>
        <input
          className="input module-search"
          type="search"
          aria-label="Поиск по семейным записям"
          placeholder="Поиск по семейным записям"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="family-tabs" role="tablist" aria-label="Разделы семьи">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? 'family-tab is-active' : 'family-tab'}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'BUDGET' && <BudgetPanel today={today} search={search} />}
      {tab === 'HEALTH' && <HealthPanel today={today} search={search} />}
      {tab === 'RELATIONSHIPS' && <RelationshipsPanel today={today} search={search} />}
      {tab === 'CHORES' && <ChoresPanel today={today} search={search} />}
      {tab === 'EVENTS' && <EventsPanel today={today} search={search} />}
    </div>
  )
}
