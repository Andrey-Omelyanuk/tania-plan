import { useMemo, useRef, useState, type FormEvent } from 'react'
import {
  BUDGET_CATEGORIES,
  BUDGET_CATEGORY_LABEL,
  BUDGET_EXPENSE_CATEGORIES,
  BUDGET_ITEM_TYPES,
  BUDGET_PERIODS,
  BUDGET_PERIOD_ACCUSATIVE,
  BUDGET_PERIOD_LABEL,
  FamilyEngine,
  dateParts,
  type BudgetCategory,
  type BudgetItemType,
  type BudgetPeriod,
  type LocalDate,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field, ProgressBar, Segmented } from '../components'
import { deadlineClass, dayMonth, formatMoney, monthName, shortDayMonth } from '../format'

const TYPE_LABEL: Record<BudgetItemType, string> = {
  EXPENSE: 'Расход',
  PAYMENT: 'Платёж',
}

function budgetBreakdown(actual: number, planned: number): string {
  const remaining = planned - actual
  const tail =
    remaining >= 0
      ? `остаток ${formatMoney(remaining)}`
      : `перерасход ${formatMoney(-remaining)}`
  return `${formatMoney(actual)} / ${formatMoney(planned)} / ${tail}`
}

export function BudgetPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const [period, setPeriod] = useState<BudgetPeriod>('MONTH')
  const summary = useMemo(
    () => FamilyEngine.budgetSummary(data.budgetItems, today, period),
    [data.budgetItems, today, period],
  )
  const [type, setType] = useState<BudgetItemType>('EXPENSE')
  const [category, setCategory] = useState<BudgetCategory>('GROCERIES')
  const [title, setTitle] = useState('')
  const [planned, setPlanned] = useState('')
  const [actual, setActual] = useState('')
  const [date, setDate] = useState(today)
  const [editingLimit, setEditingLimit] = useState<BudgetCategory | null>(null)
  const [limitDraft, setLimitDraft] = useState('')
  const [showSetup, setShowSetup] = useState(false)
  const [setupCategory, setSetupCategory] = useState<BudgetCategory>('GENERAL')
  const [setupLimit, setSetupLimit] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLElement>(null)
  const query = search.trim().toLowerCase()

  const matches = (item: (typeof data.budgetItems)[number]) =>
    !query ||
    item.title.toLowerCase().includes(query) ||
    BUDGET_CATEGORY_LABEL[item.category].toLowerCase().includes(query) ||
    TYPE_LABEL[item.type].toLowerCase().includes(query)

  const percent =
    summary.planned <= 0 ? 0 : Math.min(Math.round((summary.actual / summary.planned) * 100), 100)
  const overTotal = summary.planned > 0 && summary.actual > summary.planned

  const focusForm = (nextType: BudgetItemType) => {
    setType(nextType)
    setDate(today)
    formRef.current?.scrollIntoView({ block: 'center' })
    titleRef.current?.focus()
  }

  const setCategoryLimit = (target: BudgetCategory, limit: number) => {
    if (limit < 0) return
    const current = data.budgetItems.filter(
      (item) =>
        item.type === 'EXPENSE' &&
        item.category === target &&
        item.date >= summary.rangeStart &&
        item.date <= summary.rangeEnd &&
        (item.budgetPeriod ?? 'MONTH') === period,
    )
    if (current.length > 0) {
      const [first, ...rest] = current
      repository.saveBudgetItem({ ...first!, planned: limit, budgetPeriod: period })
      for (const item of rest) repository.saveBudgetItem({ ...item, planned: 0 })
    } else if (limit > 0) {
      repository.saveBudgetItem({
        id: newId(),
        category: target,
        title:
          target === 'GENERAL'
            ? `Общий бюджет ${BUDGET_PERIOD_ACCUSATIVE[period]}`
            : `Лимит ${BUDGET_PERIOD_ACCUSATIVE[period]}: ${BUDGET_CATEGORY_LABEL[target]}`,
        planned: limit,
        actual: 0,
        date: today,
        type: 'EXPENSE',
        budgetPeriod: period,
      })
    }
  }

  const beginLimit = (target: BudgetCategory, current: number) => {
    setEditingLimit(target)
    setLimitDraft(current > 0 ? String(current) : '')
  }

  const saveLimit = (target: BudgetCategory) => {
    setCategoryLimit(target, Math.max(0, Number(limitDraft) || 0))
    setEditingLimit(null)
  }

  const renderLimitEditor = (target: BudgetCategory, current: number) =>
    editingLimit === target ? (
      <div className="budget-limit-editor">
        <input
          className="input input--small"
          inputMode="numeric"
          aria-label={`Лимит категории ${BUDGET_CATEGORY_LABEL[target]}`}
          placeholder="Лимит, ₽"
          value={limitDraft}
          onChange={(event) => setLimitDraft(event.target.value.replace(/[^\d]/g, ''))}
          onKeyDown={(event) => event.key === 'Enter' && saveLimit(target)}
        />
        <button type="button" className="button button--small button--primary" onClick={() => saveLimit(target)}>
          Сохранить
        </button>
        <button type="button" className="button button--small" onClick={() => setEditingLimit(null)}>
          Отмена
        </button>
      </div>
    ) : (
      <button
        type="button"
        className="text-button budget-limit-button"
        aria-label={`${current > 0 ? 'Изменить' : 'Задать'} лимит: ${BUDGET_CATEGORY_LABEL[target]}`}
        onClick={() => beginLimit(target, current)}
      >
        {current > 0 ? 'Изменить лимит' : 'Задать лимит'}
      </button>
    )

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
      ...(type === 'EXPENSE' ? { budgetPeriod: period } : {}),
    })
    setTitle('')
    setPlanned('')
    setActual('')
  }

  const activeRows = summary.rows.filter((row) => row.planned > 0 || row.actual > 0)
  const emptyRows = summary.rows.filter((row) => row.planned === 0 && row.actual === 0)

  const records = [...data.budgetItems]
    .filter(matches)
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="family-panel budget-panel">
      <section className="panel">
        <div className="panel__title">Бюджет {BUDGET_PERIOD_ACCUSATIVE[period]}</div>
        <Segmented
          label="Период бюджета"
          options={BUDGET_PERIODS.map((value) => [value, BUDGET_PERIOD_LABEL[value]] as const)}
          value={period}
          onChange={(next) => {
            setPeriod(next)
            setEditingLimit(null)
            setShowSetup(false)
          }}
        />
        <div className="budget-range">
          {period === 'MONTH'
            ? `${monthName(summary.rangeStart)} ${dateParts(summary.rangeStart).year}`
            : period === 'DAY'
              ? dayMonth(summary.rangeStart)
              : `${shortDayMonth(summary.rangeStart)} – ${shortDayMonth(summary.rangeEnd)}`}
        </div>
        <div className="budget-actions">
          <button type="button" className="button button--primary button--small" onClick={() => focusForm('EXPENSE')}>
            + Расход
          </button>
          <button type="button" className="button button--small" onClick={() => focusForm('PAYMENT')}>
            + Платёж
          </button>
        </div>
        <div className="budget-total">
          {summary.planned > 0 ? (
            <>
              <div className="budget-total__numbers">
                Потрачено {budgetBreakdown(summary.actual, summary.planned)}
              </div>
              <ProgressBar percent={percent} label="Потрачено от плана" />
              {overTotal && (
                <div className="budget-warning">
                  Лимит превышен на {formatMoney(summary.actual - summary.planned)}
                </div>
              )}
            </>
          ) : (
            <div className="budget-total__numbers">
              Потрачено {formatMoney(summary.actual)} · лимит не задан
            </div>
          )}
          <div className="budget-total__actions">
            <button
              type="button"
              className="button button--small"
              onClick={() => setShowSetup((open) => !open)}
            >
              Задать бюджет
            </button>
          </div>
        </div>

        {showSetup && (
          <div className="budget-setup">
            <div className="panel__text">Лимит {BUDGET_PERIOD_ACCUSATIVE[period]}</div>
            <div className="row-fields">
              <Field label="Категория бюджета">
                <select
                  className="input"
                  aria-label="Категория бюджета"
                  value={setupCategory}
                  onChange={(event) => setSetupCategory(event.target.value as BudgetCategory)}
                >
                  {BUDGET_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {BUDGET_CATEGORY_LABEL[value]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Лимит, ₽">
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label="Лимит бюджета"
                  placeholder="Например, 15000"
                  value={setupLimit}
                  onChange={(event) => setSetupLimit(event.target.value.replace(/[^\d]/g, ''))}
                />
              </Field>
            </div>
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => {
                setCategoryLimit(setupCategory, Math.max(0, Number(setupLimit) || 0))
                setSetupLimit('')
                setShowSetup(false)
              }}
            >
              Сохранить бюджет
            </button>
          </div>
        )}

        {activeRows.length > 0 && (
          <div className="budget-categories" role="list" aria-label="Категории бюджета">
            {activeRows.map((row) => {
              const rowPercent =
                row.planned <= 0 ? 0 : Math.min(Math.round((row.actual / row.planned) * 100), 100)
              const over = row.planned > 0 && row.actual > row.planned
              return (
                <div className="budget-category" key={row.category} role="listitem">
                  <div className="budget-category__head">
                    <span className="budget-category__name">{BUDGET_CATEGORY_LABEL[row.category]}</span>
                    <span className="budget-category__value">
                      {row.planned > 0
                        ? budgetBreakdown(row.actual, row.planned)
                        : `${formatMoney(row.actual)} · без лимита`}
                    </span>
                  </div>
                  {row.planned > 0 ? (
                    <ProgressBar percent={rowPercent} label={`${BUDGET_CATEGORY_LABEL[row.category]}: факт от плана`} />
                  ) : null}
                  {over && (
                    <span className="budget-category__over">
                      Превышение на {formatMoney(row.actual - row.planned)}
                    </span>
                  )}
                  {renderLimitEditor(row.category, row.planned)}
                </div>
              )
            })}
          </div>
        )}

        {emptyRows.length > 0 && (
          <details className="budget-empty-categories">
            <summary>Остальные / без лимита ({emptyRows.length})</summary>
            <div className="budget-empty-list" role="list" aria-label="Категории без лимита">
              {emptyRows.map((row) => (
                <div className="budget-empty-row" key={row.category} role="listitem">
                  <span>{BUDGET_CATEGORY_LABEL[row.category]}</span>
                  {renderLimitEditor(row.category, row.planned)}
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="panel">
        <div className="panel__title">Ближайшие обязательные платежи</div>
        {summary.payments.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Обязательных платежей нет.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => focusForm('PAYMENT')}
            >
              Добавить платёж
            </button>
          </div>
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

      <section className="panel" ref={formRef}>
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
                {BUDGET_EXPENSE_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {BUDGET_CATEGORY_LABEL[value]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Название">
            <input
              ref={titleRef}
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
          <div className="empty empty--inline">
            <div className="empty__text">Записей не найдено.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => focusForm('EXPENSE')}
            >
              Добавить запись
            </button>
          </div>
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
