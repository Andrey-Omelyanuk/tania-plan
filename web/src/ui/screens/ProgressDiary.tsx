import { useMemo, useState } from 'react'
import { DiaryEngine, dateParts, parseLocalDate, type DiaryEntry, type DiaryTone, type LocalDate } from '../../domain'
import { Field, Sheet } from '../components'
import { fullDate, numericDate } from '../format'

export interface DiaryFields {
  expenditure: number | null
  intake: number | null
  comment: string
}

interface PeriodSelection {
  from: LocalDate | null
  to: LocalDate | null
}

export function ProgressDiary({
  entries,
  today,
  onEntryChange,
}: {
  entries: readonly DiaryEntry[]
  today: LocalDate
  onEntryChange: (date: LocalDate, entry: DiaryFields) => void
}) {
  const [period, setPeriod] = useState<PeriodSelection>({ from: null, to: null })
  const [editingPeriod, setEditingPeriod] = useState(false)
  const days = useMemo(() => DiaryEngine.days(entries, today), [entries, today])
  const total = useMemo(() => DiaryEngine.sumBalance(entries), [entries])
  const periodBalance = useMemo(
    () => DiaryEngine.periodBalance(entries, today, period.from, period.to),
    [entries, today, period],
  )
  const periodRange = DiaryEngine.resolvePeriod(today, null, null)
  const rangeText =
    period.from && period.to ? `${numericDate(period.from)} – ${numericDate(period.to)}` : 'последние 7 дней'
  const periodTone = DiaryEngine.periodTone(periodBalance)
  const cellTone = (tone: DiaryTone | null) =>
    tone === 'RED' ? 'diary__cell--red' : tone === 'GREEN' ? 'diary__cell--green' : ''
  const textTone = (tone: DiaryTone | null) =>
    tone === 'RED' ? 'diary__balance--red' : tone === 'GREEN' ? 'diary__balance--green' : ''
  const periodToneClass =
    periodTone === 'RED' ? 'diary__total--red' : periodTone === 'GREEN' ? 'diary__total--green' : ''

  return (
    <div className="diary">
      <div className="diary__table-wrap">
        <table className="diary__table" aria-label="Дневник прогресса">
          <thead>
            <tr>
              <th scope="col">Дата</th>
              <th scope="col">Расход</th>
              <th scope="col">Приход</th>
              <th scope="col">Баланс</th>
              <th scope="col">Комментарий</th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ date, entry }) => {
              const label = fullDate(date)
              const { year, month, day } = dateParts(date)
              const balance = entry ? DiaryEngine.balance(entry) : null
              const fields: DiaryFields = {
                expenditure: entry?.expenditure ?? null,
                intake: entry?.intake ?? null,
                comment: entry?.comment ?? '',
              }
              const change = (patch: Partial<DiaryFields>) => onEntryChange(date, { ...fields, ...patch })
              const numberValue = (value: number | null) => (value === null ? '' : String(value))
              const parseNumber = (value: string) => {
                const digits = value.replace(/[^\d]/g, '')
                return digits === '' ? null : Number(digits)
              }
              return (
                <tr key={date} data-date={date}>
                  <td className="diary__date">
                    <span className="diary__date-top">
                      {String(day).padStart(2, '0')}.{String(month).padStart(2, '0')}
                    </span>
                    <span className="diary__date-year">{year}</span>
                  </td>
                  <td className={cellTone(DiaryEngine.expenseTone(fields.expenditure))}>
                    <input
                      className="input diary__input"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Расход калорий за ${label}`}
                      value={numberValue(fields.expenditure)}
                      onChange={(event) => change({ expenditure: parseNumber(event.target.value) })}
                    />
                  </td>
                  <td className={cellTone(DiaryEngine.intakeTone(fields.intake))}>
                    <input
                      className="input diary__input"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Приход калорий за ${label}`}
                      value={numberValue(fields.intake)}
                      onChange={(event) => change({ intake: parseNumber(event.target.value) })}
                    />
                  </td>
                  <td className={`diary__balance ${textTone(DiaryEngine.balanceTone(balance))}`.trim()}>
                    {balance === null ? '' : String(balance)}
                  </td>
                  <td>
                    <input
                      className="input diary__input"
                      autoComplete="off"
                      aria-label={`Комментарий за ${label}`}
                      value={fields.comment}
                      onChange={(event) => change({ comment: event.target.value })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <aside className="diary__summary" aria-label="Итоги дневника">
        <div className="diary__total">
          <div className="diary__total-title">Общий баланс</div>
          <div className="diary__total-value" data-testid="diary-total">
            {total === null ? '' : String(total)}
          </div>
        </div>
        <button
          type="button"
          className={`diary__total diary__total--button ${periodToneClass}`.trim()}
          aria-label={`За период: ${rangeText}`}
          onClick={() => setEditingPeriod(true)}
        >
          <span className="diary__total-title">За период</span>
          <span className="diary__total-value" data-testid="diary-period">
            {periodBalance === null ? '' : String(periodBalance)}
          </span>
          <span className="diary__total-range">{rangeText}</span>
        </button>
      </aside>

      {editingPeriod && (
        <DiaryPeriodDialog
          from={period.from}
          to={period.to}
          fallback={periodRange}
          onClose={() => setEditingPeriod(false)}
          onApply={(from, to) => {
            setPeriod({ from, to })
            setEditingPeriod(false)
          }}
        />
      )}
    </div>
  )
}

function DiaryPeriodDialog({
  from,
  to,
  fallback,
  onClose,
  onApply,
}: {
  from: LocalDate | null
  to: LocalDate | null
  fallback: { from: LocalDate; to: LocalDate }
  onClose: () => void
  onApply: (from: LocalDate | null, to: LocalDate | null) => void
}) {
  const [fromText, setFromText] = useState(from ?? '')
  const [toText, setToText] = useState(to ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    if (!fromText && !toText) return onApply(null, null)
    if (!fromText || !toText) return setError('Укажите обе даты или оставьте пустыми')
    const start = parseLocalDate(fromText)
    const end = parseLocalDate(toText)
    if (!start || !end) return setError('Укажите корректные даты')
    if (start > end) return setError('Начало периода позже конца')
    onApply(start, end)
  }

  return (
    <Sheet
      open
      title="За период"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose}>
            Отмена
          </button>
          <button type="button" className="button button--primary" onClick={submit}>
            Применить
          </button>
        </>
      }
    >
      <p className="sheet__text">
        Если даты не выбраны, берутся последние 7 дней: {numericDate(fallback.from)} – {numericDate(fallback.to)}.
      </p>
      <div className="row-fields">
        <Field label="От">
          <input
            className="input"
            type="date"
            value={fromText}
            onChange={(event) => {
              setFromText(event.target.value)
              setError(null)
            }}
          />
        </Field>
        <Field label="До">
          <input
            className="input"
            type="date"
            value={toText}
            onChange={(event) => {
              setToText(event.target.value)
              setError(null)
            }}
          />
        </Field>
      </div>
      {(fromText || toText) && (
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setFromText('')
            setToText('')
            setError(null)
          }}
        >
          Последние 7 дней
        </button>
      )}
      {error && (
        <div className="form__error" role="alert">
          {error}
        </div>
      )}
    </Sheet>
  )
}
