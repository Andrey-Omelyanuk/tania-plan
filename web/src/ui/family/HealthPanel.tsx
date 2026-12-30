import { useMemo, useState, type FormEvent } from 'react'
import {
  HEALTH_EVENT_TYPES,
  HEALTH_STATUS_LABEL,
  HEALTH_TYPE_LABEL,
  RECURRENCE_KINDS,
  RECURRENCE_LABEL,
  FamilyEngine,
  effectiveHealthStatus,
  type HealthEventType,
  type HealthStatus,
  type LocalDate,
  type RecurrenceKind,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field, Segmented } from '../components'
import { deadlineClass, dayMonth, shortDayMonth } from '../format'

type StatusFilter = HealthStatus | 'ALL'

const FILTER_OPTIONS: ReadonlyArray<readonly [StatusFilter, string]> = [
  ['ALL', 'Все'],
  ['PLANNED', 'Запланировано'],
  ['DONE', 'Сделано'],
  ['OVERDUE', 'Просрочено'],
]

export function HealthPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const query = search.trim().toLowerCase()
  const [filter, setFilter] = useState<StatusFilter>('ALL')

  const [subject, setSubject] = useState('')
  const [type, setType] = useState<HealthEventType>('CHECKUP')
  const [dueDate, setDueDate] = useState(today)
  const [recurrence, setRecurrence] = useState<RecurrenceKind>('NONE')
  const [notes, setNotes] = useState('')

  const [pet, setPet] = useState('')
  const [vaccine, setVaccine] = useState('')
  const [petDue, setPetDue] = useState(today)
  const [petNext, setPetNext] = useState('')

  const counts = useMemo(
    () => FamilyEngine.healthCounts(data.healthEvents, today),
    [data.healthEvents, today],
  )

  const events = FamilyEngine.upcomingHealth(data.healthEvents, today).filter((event) => {
    const status = effectiveHealthStatus(event, today)
    if (filter !== 'ALL' && status !== filter) return false
    if (!query) return true
    return (
      event.subject.toLowerCase().includes(query) ||
      event.notes.toLowerCase().includes(query) ||
      HEALTH_TYPE_LABEL[event.type].toLowerCase().includes(query)
    )
  })

  const vaccinations = data.petVaccinations
    .filter((item) => {
      const status: HealthStatus = item.doneDate !== null ? 'DONE' : item.dueDate < today ? 'OVERDUE' : 'PLANNED'
      if (filter !== 'ALL' && status !== filter) return false
      if (!query) return true
      return (
        item.pet.toLowerCase().includes(query) ||
        item.vaccine.toLowerCase().includes(query) ||
        'прививка'.includes(query)
      )
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  const addEvent = (event: FormEvent) => {
    event.preventDefault()
    if (!subject.trim()) return
    repository.saveHealthEvent({
      id: newId(),
      subject: subject.trim(),
      type,
      dueDate,
      recurrence,
      status: 'PLANNED',
      notes: notes.trim(),
    })
    setSubject('')
    setNotes('')
  }

  const addVaccination = (event: FormEvent) => {
    event.preventDefault()
    if (!pet.trim() || !vaccine.trim()) return
    repository.savePetVaccination({
      id: newId(),
      pet: pet.trim(),
      vaccine: vaccine.trim(),
      dueDate: petDue,
      doneDate: null,
      nextDue: petNext || null,
    })
    setPet('')
    setVaccine('')
    setPetNext('')
  }

  return (
    <div className="family-panel health-panel">
      <div className="family-summary-row">
        <span className="summary-pill">Запланировано: {counts.PLANNED}</span>
        <span className="summary-pill">Сделано: {counts.DONE}</span>
        <span className={counts.OVERDUE > 0 ? 'summary-pill deadline--overdue' : 'summary-pill'}>
          Просрочено: {counts.OVERDUE}
        </span>
      </div>

      <Segmented label="Статус здоровья" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />

      <section className="panel">
        <div className="panel__title">Здоровье и дела</div>
        {events.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Записей не найдено.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('health-subject')?.focus()}
            >
              Создать событие
            </button>
          </div>
        ) : (
          <div className="record-list">
            {events.map((event) => {
              const status = effectiveHealthStatus(event, today)
              return (
                <div className="record-row health-row" key={event.id}>
                  <div className="record-row__body">
                    <div className="record-row__title">
                      {event.subject || 'Без имени'}
                      <span className="record-row__type"> · {HEALTH_TYPE_LABEL[event.type]}</span>
                    </div>
                    <div className="record-row__meta">
                      <span className={deadlineClass(event.dueDate, today, status === 'DONE')}>
                        до {dayMonth(event.dueDate)}
                      </span>
                      {event.recurrence !== 'NONE' && ` · ${RECURRENCE_LABEL[event.recurrence]}`}
                    </div>
                    {event.notes && <div className="record-row__note">{event.notes}</div>}
                    <span
                      className={
                        status === 'OVERDUE'
                          ? 'tag tag--deadline-overdue'
                          : 'tag'
                      }
                    >
                      {HEALTH_STATUS_LABEL[status]}
                    </span>
                  </div>
                  {status !== 'DONE' && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => repository.completeHealthEvent(event.id)}
                    >
                      Сделано
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label={`Удалить событие здоровья: ${event.subject}`}
                    onClick={() => repository.deleteHealthEvent(event.id)}
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">Прививки и визиты питомцев</div>
        {vaccinations.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Прививок не найдено.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('health-pet')?.focus()}
            >
              Создать прививку
            </button>
          </div>
        ) : (
          <div className="record-list">
            {vaccinations.map((item) => {
              const done = item.doneDate !== null
              const overdue = !done && item.dueDate < today
              return (
                <div className="record-row" key={item.id}>
                  <div className="record-row__body">
                    <div className="record-row__title">
                      {item.pet}: {item.vaccine}
                    </div>
                    <div className="record-row__meta">
                      <span className={deadlineClass(item.dueDate, today, done)}>
                        срок {shortDayMonth(item.dueDate)}
                      </span>
                      {done && ` · сделано ${shortDayMonth(item.doneDate!)}`}
                      {item.nextDue && ` · следующая ${shortDayMonth(item.nextDue)}`}
                    </div>
                    <span className={overdue ? 'tag tag--deadline-overdue' : 'tag'}>
                      {done ? 'Сделано' : overdue ? 'Просрочено' : 'Запланировано'}
                    </span>
                  </div>
                  {!done && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => repository.completePetVaccination(item.id)}
                    >
                      Сделано
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label={`Удалить прививку: ${item.pet} ${item.vaccine}`}
                    onClick={() => repository.deletePetVaccination(item.id)}
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">Добавить событие здоровья</div>
        <form className="family-form" onSubmit={addEvent}>
          <div className="row-fields">
            <Field label="Кто">
              <input
                id="health-subject"
                className="input"
                aria-label="Кто — событие здоровья"
                placeholder="Кот Барсик, мама, я"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>
            <Field label="Тип">
              <select
                className="input"
                aria-label="Тип события здоровья"
                value={type}
                onChange={(e) => setType(e.target.value as HealthEventType)}
              >
                {HEALTH_EVENT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {HEALTH_TYPE_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="row-fields">
            <Field label="Дата">
              <input
                className="input"
                type="date"
                aria-label="Дата события здоровья"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </Field>
            <Field label="Повторение">
              <select
                className="input"
                aria-label="Повторение события здоровья"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceKind)}
              >
                {RECURRENCE_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {RECURRENCE_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Заметка">
            <input
              className="input"
              aria-label="Заметка к событию здоровья"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <button type="submit" className="button button--primary button--wide">
            Добавить событие
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel__title">Добавить прививку питомцу</div>
        <form className="family-form" onSubmit={addVaccination}>
          <div className="row-fields">
            <Field label="Питомец">
              <input
                id="health-pet"
                className="input"
                aria-label="Имя питомца"
                placeholder="Барсик"
                value={pet}
                onChange={(e) => setPet(e.target.value)}
              />
            </Field>
            <Field label="Прививка">
              <input
                className="input"
                aria-label="Название прививки"
                placeholder="Комплексная"
                value={vaccine}
                onChange={(e) => setVaccine(e.target.value)}
              />
            </Field>
          </div>
          <div className="row-fields">
            <Field label="Срок">
              <input
                className="input"
                type="date"
                aria-label="Срок прививки"
                value={petDue}
                onChange={(e) => setPetDue(e.target.value)}
              />
            </Field>
            <Field label="Следующая (необязательно)">
              <input
                className="input"
                type="date"
                aria-label="Следующая прививка"
                value={petNext}
                onChange={(e) => setPetNext(e.target.value)}
              />
            </Field>
          </div>
          <button type="submit" className="button button--primary button--wide">
            Добавить прививку
          </button>
        </form>
      </section>
    </div>
  )
}
