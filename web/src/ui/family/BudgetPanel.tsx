import { useMemo, useState, type FormEvent } from 'react'
import {
  BUDGET_CATEGORIES,
  BUDGET_CATEGORY_LABEL,
  BUDGET_ITEM_TYPES,
  FamilyEngine,
  type BudgetCategory,
  type BudgetItemType,
  type LocalDate,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field, ProgressBar } from '../components'
import { deadlineClass, dayMonth, formatMoney, shortDayMonth } from '../format'

const TYPE_LABEL: Record<BudgetItemType, string> = {
  EXPENSE: 'Расход',
  PAYMENT: 'Платёж',
}

export function BudgetPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const summary = useMemo(() => FamilyEngine.budgetSummary(data.budgetItems, today), [data.budgetItems, today])
  const [type, setType] = useState<BudgetItemType>('EXPENSE')
  const [category, setCategory] = useState<BudgetCategory>('GROCERIES')
  const [title, setTitle] = useState('')
  const [planned, setPlanned] = useState('')
  const [actual, setActual] = useState('')
  const [date, setDate] = useState(today)
  const query = search.trim().toLowerCase()

  const matches = (item: (typeof data.budgetItems)[number]) =>
    !query ||
    item.title.toLowerCase().includes(query) ||
    BUDGET_CATEGORY_LABEL[item.category].toLowerCase().includes(query) ||
    TYPE_LABEL[item.type].toLowerCase().includes(query)

  const percent =
    summary.planned <= 0 ? 0 : Math.min(Math.round((summary.actual / summary.planned) * 100), 100)

  const addItem = (event: FormEvent) => {
    event.preventDefault()
    const planValue = Math.max(0, Number(planned) || 0)
    const factValue = type === 'EXPENSE' ? Math.max(0, Number(actual) || 0) : 0
    if (planValue <= 0 && factValue <= 0) return
    repository.saveBudgetItem({
      id: newId(),
      category,
      title: title.trim() || (type === 'PAYMENT' ? 'Обязательный платёж' : BUDGET_CATEGORY_LABEL[category]),
      planned: planValue,
      actual: factValue,
      date,
      type,
    })
    setTitle('')
    setPlanned('')
    setActual('')
  }

  const records = [...data.budgetItems]
    .filter(matches)
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="family-panel budget-panel">
      <section className="panel">
        <div className="panel__title">Бюджет месяца</div>
        <div className="budget-total">
          <div className="budget-total__numbers">
            Потрачено {formatMoney(summary.actual)} из {formatMoney(summary.planned)}
          </div>
          <ProgressBar percent={percent} label="Потрачено от плана" />
        </div>
        <div className="budget-categories" role="list" aria-label="Категории бюджета">
          {summary.rows.map((row) => {
            const rowPercent =
              row.planned <= 0 ? 0 : Math.min(Math.round((row.actual / row.planned) * 100), 100)
            const over = row.planned > 0 && row.actual > row.planned
            return (
              <div className="budget-category" key={row.category} role="listitem">
                <div className="budget-category__head">
                  <span className="budget-category__name">{BUDGET_CATEGORY_LABEL[row.category]}</span>
                  <span className="budget-category__value">
                    {formatMoney(row.actual)} / {formatMoney(row.planned)}
                  </span>
                </div>
                <ProgressBar percent={rowPercent} label={`${BUDGET_CATEGORY_LABEL[row.category]}: факт от плана`} />
                {over && <span className="budget-category__over">лимит превышен</span>}
              </div>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel__title">Ближайшие обязательные платежи</div>
        {summary.payments.length === 0 ? (
          <div className="panel__text">Обязательных платежей нет.</div>
        ) : (
          <div className="budget-payments">
            {summary.payments.slice(0, 6).map((payment) => (
              <div className="budget-payment" key={payment.id}>
                <div className="budget-payment__body">
                  <div className="budget-payment__title">{payment.title || BUDGET_CATEGORY_LABEL[payment.category]}</div>
                  <div className={`budget-payment__meta ${deadlineClass(payment.date, today)}`}>
                    {dayMonth(payment.date)} · {formatMoney(payment.planned)}
                  </div>
                </div>
                <button
                  type="button"
                  className="button button--small"
                  onClick={() =>
                    repository.saveBudgetItem({
                      ...payment,
                      actual: payment.planned > 0 ? payment.planned : 1,
                    })
                  }
                >
                  Оплатить
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">Добавить запись</div>
        <form className="family-form" onSubmit={addItem}>
          <div className="row-fields">
            <Field label="Тип записи">
              <select
                className="input"
                aria-label="Тип записи"
                value={type}
                onChange={(e) => setType(e.target.value as BudgetItemType)}
              >
                {BUDGET_ITEM_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {TYPE_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Категория">
              <select
                className="input"
                aria-label="Категория"
                value={category}
                onChange={(e) => setCategory(e.target.value as BudgetCategory)}
              >
                {BUDGET_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {BUDGET_CATEGORY_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Название">
            <input
              className="input"
              aria-label="Название записи бюджета"
              placeholder={type === 'PAYMENT' ? 'Например, Квартплата' : 'Например, Продукты'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <div className="row-fields">
            <Field label={type === 'PAYMENT' ? 'Сумма, ₽' : 'План, ₽'}>
              <input
                className="input"
                inputMode="numeric"
                aria-label={type === 'PAYMENT' ? 'Сумма платежа' : 'План, рублей'}
                value={planned}
                onChange={(e) => setPlanned(e.target.value.replace(/[^\d]/g, ''))}
              />
            </Field>
            {type === 'EXPENSE' && (
              <Field label="Факт, ₽">
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="Факт, рублей"
                  value={actual}
                  onChange={(e) => setActual(e.target.value.replace(/[^\d]/g, ''))}
                />
              </Field>
            )}
          </div>
          <Field label="Дата">
            <input
              className="input"
              type="date"
              aria-label="Дата записи бюджета"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <button type="submit" className="button button--primary button--wide">
            Добавить
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel__title">Записи бюджета</div>
        {records.length === 0 ? (
          <div className="panel__text">Записей не найдено.</div>
        ) : (
          <div className="record-list">
            {records.map((item) => (
              <div className="record-row" key={item.id}>
                <div className="record-row__body">
                  <div className="record-row__title">
                    {item.title || BUDGET_CATEGORY_LABEL[item.category]}
                  </div>
                  <div className="record-row__meta">
                    {TYPE_LABEL[item.type]} · {BUDGET_CATEGORY_LABEL[item.category]} ·{' '}
                    {shortDayMonth(item.date)} · {formatMoney(item.actual)} / {formatMoney(item.planned)}
                  </div>
                </div>
                {item.type === 'PAYMENT' && FamilyEngine.isPaymentPaid(item) ? (
                  <span className="tag">Оплачен</span>
                ) : item.type === 'PAYMENT' ? (
                  <button
                    type="button"
                    className="button button--small"
                    onClick={() =>
                      repository.saveBudgetItem({
                        ...item,
                        actual: item.planned > 0 ? item.planned : 1,
                      })
                    }
                  >
                    Оплатить
                  </button>
                ) : null}
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  aria-label={`Удалить запись: ${item.title || BUDGET_CATEGORY_LABEL[item.category]}`}
                  onClick={() => repository.deleteBudgetItem(item.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
