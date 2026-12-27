import { useMemo } from 'react'
import { DiaryEngine, type DiaryEntry, type LocalDate } from '../../domain'
import { fullDate } from '../format'

export interface DiaryFields {
  expenditure: number | null
  intake: number | null
  comment: string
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
  const days = useMemo(() => DiaryEngine.days(entries, today), [entries, today])
  const total = useMemo(() => DiaryEngine.sumBalance(entries), [entries])
  const week = useMemo(() => DiaryEngine.weekBalance(entries, today), [entries, today])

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
                  <td className="diary__date">{label}</td>
                  <td>
                    <input
                      className="input diary__input"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Расход калорий за ${label}`}
                      value={numberValue(fields.expenditure)}
                      onChange={(event) => change({ expenditure: parseNumber(event.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      className="input diary__input"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`Приход калорий за ${label}`}
                      value={numberValue(fields.intake)}
                      onChange={(event) => change({ intake: parseNumber(event.target.value) })}
                    />
                  </td>
                  <td className="diary__balance">{balance === null ? '' : String(balance)}</td>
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
        <div className="diary__total">
          <div className="diary__total-title">За 7 дней</div>
          <div className="diary__total-value" data-testid="diary-week">
            {week === null ? '' : String(week)}
          </div>
        </div>
      </aside>
    </div>
  )
}
