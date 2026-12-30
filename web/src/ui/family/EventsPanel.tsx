import { useMemo, useState, type FormEvent } from 'react'
import {
  FAMILY_REMINDERS,
  FAMILY_REMINDER_LABEL,
  FamilyEngine,
  PeriodCalendar,
  dateParts,
  localDate,
  plusMonths,
  type FamilyReminder,
  type LocalDate,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field } from '../components'
import { deadlineClass, dayMonth, monthName } from '../format'

export function EventsPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState('')
  const [participants, setParticipants] = useState('')
  const [reminder, setReminder] = useState<FamilyReminder>('DAY_BEFORE')
  const [monthCursor, setMonthCursor] = useState<LocalDate>(
    localDate(dateParts(today).year, dateParts(today).month, 1),
  )

  const reminders = useMemo(
    () => FamilyEngine.activeReminders(data.familyEvents, today),
    [data.familyEvents, today],
  )
  const query = search.trim().toLowerCase()
  const events = FamilyEngine.upcomingEvents(data.familyEvents, today).filter(
    (event) =>
      !query ||
      event.title.toLowerCase().includes(query) ||
      event.participants.some((person) => person.toLowerCase().includes(query)),
  )

  const addEvent = (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    repository.saveFamilyEvent({
      id: newId(),
      title: title.trim(),
      date,
      time,
      participants: participants
        .split(',')
        .map((person) => person.trim())
        .filter(Boolean),
      reminder,
    })
    setTitle('')
    setTime('')
    setParticipants('')
  }

  return (
    <div className="family-panel events-panel">
      <section className="panel">
        <div className="panel__title">Напоминания</div>
        {reminders.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Активных напоминаний нет.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('event-title')?.focus()}
            >
              Создать событие
            </button>
          </div>
        ) : (
          <div className="record-list">
            {reminders.map((event) => (
              <div className="record-row reminder-row" key={event.id}>
                <div className="record-row__body">
                  <div className="record-row__title">{event.title}</div>
                  <div className="record-row__meta">
                    <span className={deadlineClass(event.date, today)}>
                      {event.date === today ? 'Сегодня' : dayMonth(event.date)}
                    </span>
                    {event.time && ` · ${event.time}`}
                  </div>
                </div>
                <span className="tag">Напоминание</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">
          Календарь событий · {monthName(monthCursor)} {dateParts(monthCursor).year}
        </div>
        <div className="blog-calendar__nav">
          <button
            type="button"
            className="button button--small"
            aria-label="Предыдущий месяц событий"
            onClick={() => setMonthCursor(plusMonths(monthCursor, -1))}
          >
            ←
          </button>
          <button
            type="button"
            className="button button--small"
            aria-label="Следующий месяц событий"
            onClick={() => setMonthCursor(plusMonths(monthCursor, 1))}
          >
            →
          </button>
        </div>
        <div className="family-calendar" role="group" aria-label="Календарь событий семьи">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((name) => (
            <div className="blog-calendar__weekday" key={name}>
              {name}
            </div>
          ))}
          {PeriodCalendar.monthGrid(monthCursor)
            .flat()
            .map((day, index) => {
              if (day === null) {
                return <div key={`event-blank-${index}`} className="blog-calendar__blank" />
              }
              const onDay = data.familyEvents.filter((event) => event.date === day)
              return (
                <div
                  key={day}
                  className={onDay.length > 0 ? 'family-calendar__day has-event' : 'family-calendar__day'}
                  data-date={day}
                  aria-label={
                    onDay.length > 0
                      ? `День ${dateParts(day).day}, событий: ${onDay.map((event) => event.title).join(', ')}`
                      : `День ${dateParts(day).day}`
                  }
                >
                  {dateParts(day).day}
                </div>
              )
            })}
        </div>
      </section>

      <section className="panel">
        <div className="panel__title">События семьи</div>
        {events.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Событий не найдено.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('event-title')?.focus()}
            >
              Создать событие
            </button>
          </div>
        ) : (
          <div className="record-list">
            {events.map((event) => (
              <div className="record-row" key={event.id}>
                <div className="record-row__body">
                  <div className="record-row__title">{event.title}</div>
                  <div className="record-row__meta">
                    <span className={deadlineClass(event.date, today)}>{dayMonth(event.date)}</span>
                    {event.time && ` · ${event.time}`}
                    {event.participants.length > 0 && ` · ${event.participants.join(', ')}`}
                  </div>
                  <div className="record-row__meta">{FAMILY_REMINDER_LABEL[event.reminder]}</div>
                </div>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  aria-label={`Удалить событие: ${event.title}`}
                  onClick={() => repository.deleteFamilyEvent(event.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">Добавить событие</div>
        <form className="family-form" onSubmit={addEvent}>
          <Field label="Название события">
            <input
              id="event-title"
              className="input"
              aria-label="Название события"
              placeholder="День рождения, поездка, визит"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <div className="row-fields">
            <Field label="Дата">
              <input
                className="input"
                type="date"
                aria-label="Дата события"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label="Время">
              <input
                className="input"
                type="time"
                aria-label="Время события"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Участники (через запятую)">
            <input
              className="input"
              aria-label="Участники события"
              value={participants}
              onChange={(e) => setParticipants(e.target.value)}
            />
          </Field>
          <Field label="Напоминание">
            <select
              className="input"
              aria-label="Напоминание о событии"
              value={reminder}
              onChange={(e) => setReminder(e.target.value as FamilyReminder)}
            >
              {FAMILY_REMINDERS.map((value) => (
                <option key={value} value={value}>
                  {FAMILY_REMINDER_LABEL[value]}
                </option>
              ))}
            </select>
          </Field>
          <button type="submit" className="button button--primary button--wide">
            Добавить событие
          </button>
        </form>
        <p className="panel__text">
          События семьи хранятся здесь отдельно и не дублируют задачи планировщика.
        </p>
      </section>
    </div>
  )
}
