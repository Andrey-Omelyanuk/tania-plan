import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  RELATIONSHIP_RITUALS,
  FamilyEngine,
  type LocalDate,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field } from '../components'
import { dayMonth, formatPoints, shortDayMonth } from '../format'

export function RelationshipsPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const pulse = useMemo(
    () => FamilyEngine.relationshipPulse(data.relationshipCheckins, today),
    [data.relationshipCheckins, today],
  )
  const [date, setDate] = useState(today)
  const [mood, setMood] = useState(4)
  const [gratitude, setGratitude] = useState('')
  const [improvement, setImprovement] = useState('')
  const [plan, setPlan] = useState('')
  const [rituals, setRituals] = useState<string[]>([])
  const formRef = useRef<HTMLElement>(null)
  const moodRef = useRef<HTMLDivElement>(null)
  const gratitudeRef = useRef<HTMLTextAreaElement>(null)

  const existing = FamilyEngine.checkinOn(data.relationshipCheckins, date)

  const focusCheckin = (focusMood = false) => {
    formRef.current?.scrollIntoView({ block: 'start' })
    if (focusMood) moodRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    else gratitudeRef.current?.focus()
  }

  // Choosing another date (or opening an existing check-in) fills the form with that week's notes.
  useEffect(() => {
    const checkin = FamilyEngine.checkinOn(data.relationshipCheckins, date)
    setMood(checkin?.mood ?? 4)
    setGratitude(checkin?.gratitude ?? '')
    setImprovement(checkin?.improvement ?? '')
    setPlan(checkin?.plan ?? '')
    setRituals(checkin?.rituals ?? [])
    // Only the chosen date and the entry for it should reset the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, existing?.id])

  const toggleRitual = (ritual: string) => {
    setRituals((current) =>
      current.includes(ritual) ? current.filter((item) => item !== ritual) : [...current, ritual],
    )
  }

  const save = (event: FormEvent) => {
    event.preventDefault()
    repository.saveRelationshipCheckin({
      id: existing?.id ?? newId(),
      date,
      mood,
      gratitude: gratitude.trim(),
      improvement: improvement.trim(),
      plan: plan.trim(),
      rituals,
    })
  }

  const query = search.trim().toLowerCase()
  const list = [...data.relationshipCheckins]
    .filter(
      (checkin) =>
        !query ||
        checkin.date.includes(query) ||
        checkin.gratitude.toLowerCase().includes(query) ||
        checkin.improvement.toLowerCase().includes(query) ||
        checkin.plan.toLowerCase().includes(query),
    )
    .sort((a, b) => b.date.localeCompare(a.date))

  const moodPoints = pulse.trend
    .map((cell, index) => {
      if (cell.mood === null) return null
      const x = 6 + (index * 228) / Math.max(pulse.trend.length - 1, 1)
      const y = 54 - ((cell.mood - 1) / 4) * 44
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .filter((point): point is string => point !== null)

  return (
    <div className="family-panel relationships-panel">
      <section className="panel pulse-panel">
        <div className="panel__title-row">
          <div className="panel__title">Пульс недели</div>
          <button
            type="button"
            className="button button--primary button--small"
            onClick={() => focusCheckin()}
          >
            Заполнить чек-ин
          </button>
        </div>
        <div className="pulse-summary">
          <div className="pulse-metric">
            <span className="pulse-metric__label">Настроение</span>
            {pulse.currentWeekMood === null ? (
              <button
                type="button"
                className="pulse-mood-cta"
                onClick={() => focusCheckin(true)}
              >
                Оценить 1–5
              </button>
            ) : (
              <span className="pulse-metric__value">{`${formatPoints(pulse.currentWeekMood)}/5`}</span>
            )}
          </div>
          <div className="pulse-metric">
            <span className="pulse-metric__label">Ритуалы</span>
            <span className="pulse-metric__value">
              {pulse.ritualsDone}/{RELATIONSHIP_RITUALS.length}
            </span>
          </div>
          <div className="pulse-metric pulse-metric--wide">
            <span className="pulse-metric__label">Тема для разговора</span>
            <span className="pulse-metric__value pulse-metric__value--text">
              {pulse.topic || 'пока нет'}
            </span>
          </div>
        </div>

        <div className="pulse-chart">
          {moodPoints.length === 0 ? (
            <div
              className="pulse-chart__skeleton"
              role="img"
              aria-label="Здесь появится тренд пульса после первого чек-ина"
            >
              <svg className="pulse-chart__svg" viewBox="0 0 240 60" aria-hidden="true">
                <line x1="6" y1="54" x2="234" y2="54" className="pulse-chart__axis" />
                <line x1="6" y1="32" x2="234" y2="32" className="pulse-chart__axis" />
                <line x1="6" y1="10" x2="234" y2="10" className="pulse-chart__axis" />
                <polyline
                  points="6,44 40,36 74,40 108,26 142,32 176,22 234,30"
                  className="pulse-chart__skeleton-line"
                />
                {[6, 44, 82, 120, 158, 196, 234].map((x, index) => (
                  <circle key={x} cx={x} cy={[44, 36, 40, 26, 32, 22, 30][index]} r="3" className="pulse-chart__skeleton-point" />
                ))}
              </svg>
              <div className="panel__text">Здесь появится тренд пульса после первого чек-ина.</div>
            </div>
          ) : (
            <svg
              className="pulse-chart__svg"
              viewBox="0 0 240 60"
              role="img"
              aria-label="Тренд пульса по неделям"
            >
              <line x1="6" y1="54" x2="234" y2="54" className="pulse-chart__axis" />
              <line x1="6" y1="32" x2="234" y2="32" className="pulse-chart__axis" />
              <line x1="6" y1="10" x2="234" y2="10" className="pulse-chart__axis" />
              <polyline points={moodPoints.join(' ')} className="pulse-chart__line" />
              {pulse.trend.map((cell, index) => {
                if (cell.mood === null) return null
                const x = 6 + (index * 228) / Math.max(pulse.trend.length - 1, 1)
                const y = 54 - ((cell.mood - 1) / 4) * 44
                return (
                  <circle key={cell.weekStart} cx={x} cy={y} r="3.5" className="pulse-chart__point">
                    <title>
                      Неделя {dayMonth(cell.weekStart)}: {formatPoints(cell.mood)}/5
                    </title>
                  </circle>
                )
              })}
            </svg>
          )}
        </div>
        <p className="panel__text">
          Чек-ин — это заметка о неделе, а не оценка близких: настроение, благодарности и то, что хочется
          улучшить.
        </p>
      </section>

      <section className="panel" ref={formRef}>
        <div className="panel__title">Недельный чек-ин</div>
        <form className="family-form" onSubmit={save}>
          <Field label="Дата чек-ина">
            <input
              className="input"
              type="date"
              aria-label="Дата чек-ина"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <div className="field">
            <span className="field__label">Настроение недели (1–5)</span>
            <div className="mood-scale" role="radiogroup" aria-label="Настроение недели" ref={moodRef}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={mood === value}
                  aria-label={`Настроение ${value}`}
                  className={mood === value ? 'mood-scale__item is-active' : 'mood-scale__item'}
                  onClick={() => setMood(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <Field label="Что порадовало и благодарности">
            <textarea
              ref={gratitudeRef}
              className="input family-textarea"
              aria-label="Что порадовало"
              rows={2}
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
            />
          </Field>
          <Field label="Что хочу улучшить">
            <textarea
              className="input family-textarea"
              aria-label="Что хочу улучшить"
              rows={2}
              value={improvement}
              onChange={(e) => setImprovement(e.target.value)}
            />
          </Field>
          <Field label="Планы на неделю">
            <textarea
              className="input family-textarea"
              aria-label="Планы на неделю"
              rows={2}
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
            />
          </Field>
          <div className="field">
            <span className="field__label">Ритуалы недели</span>
            <div className="ritual-list">
              {RELATIONSHIP_RITUALS.map((ritual) => (
                <label className="ritual-check" key={ritual}>
                  <input
                    type="checkbox"
                    checked={rituals.includes(ritual)}
                    onChange={() => toggleRitual(ritual)}
                  />
                  <span>{ritual}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="button-row">
            {existing && (
              <button
                type="button"
                className="button button--danger"
                onClick={() => {
                  repository.deleteRelationshipCheckin(existing.id)
                  setGratitude('')
                  setImprovement('')
                  setPlan('')
                  setRituals([])
                  setMood(4)
                }}
              >
                Удалить
              </button>
            )}
            <button type="submit" className="button button--primary">
              Сохранить чек-ин
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel__title">Заметки по неделям</div>
        {list.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Чек-инов пока нет.</div>
            <button type="button" className="button button--small" onClick={() => focusCheckin(true)}>
              Заполнить чек-ин
            </button>
          </div>
        ) : (
          <div className="record-list">
            {list.map((checkin) => (
              <article className="checkin-card" key={checkin.id}>
                <div className="checkin-card__head">
                  <strong>{shortDayMonth(checkin.date)}</strong>
                  <span className="tag">Настроение {checkin.mood}/5</span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setDate(checkin.date)}
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label={`Удалить чек-ин за ${shortDayMonth(checkin.date)}`}
                    onClick={() => repository.deleteRelationshipCheckin(checkin.id)}
                  >
                    ×
                  </button>
                </div>
                {checkin.gratitude && <p className="checkin-card__line">Порадовало: {checkin.gratitude}</p>}
                {checkin.improvement && <p className="checkin-card__line">Улучшить: {checkin.improvement}</p>}
                {checkin.plan && <p className="checkin-card__line">Планы: {checkin.plan}</p>}
                {checkin.rituals.length > 0 && (
                  <div className="tag-row">
                    {checkin.rituals.map((ritual) => (
                      <span className="tag" key={ritual}>
                        {ritual}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
