import { useMemo, useState, type FormEvent } from 'react'
import {
  RECURRENCE_KINDS,
  RECURRENCE_LABEL,
  FamilyEngine,
  type LocalDate,
  type RecurrenceKind,
} from '../../domain'
import { newId } from '../../data/ids'
import { usePlannerData, useRepository } from '../PlannerContext'
import { Field, QuickAdd, Segmented } from '../components'
import { dayMonth } from '../format'

type ChoreFilter = 'ALL' | 'TODO' | 'DONE'
const FILTER_OPTIONS: ReadonlyArray<readonly [ChoreFilter, string]> = [
  ['ALL', 'Все'],
  ['TODO', 'Открытые'],
  ['DONE', 'Сделанные'],
]

export function ChoresPanel({ today, search }: { today: LocalDate; search: string }) {
  const data = usePlannerData()
  const repository = useRepository()
  const [filter, setFilter] = useState<ChoreFilter>('TODO')
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [due, setDue] = useState(today)
  const [recurrence, setRecurrence] = useState<RecurrenceKind>('NONE')
  const query = search.trim().toLowerCase()

  const rotation = useMemo(() => FamilyEngine.rotation(data.chores), [data.chores])
  const openChores = FamilyEngine.openChores(data.chores)
  const todayChores = openChores.filter((chore) => chore.due === today)
  const overdueChores = openChores.filter((chore) => chore.due !== null && chore.due < today)
  const openShopping = data.shoppingItems.filter((item) => !item.done).length

  const chores = [...data.chores]
    .filter((chore) => {
      if (filter === 'TODO' && chore.status !== 'TODO') return false
      if (filter === 'DONE' && chore.status !== 'DONE') return false
      if (!query) return true
      return (
        chore.title.toLowerCase().includes(query) ||
        chore.assignee.toLowerCase().includes(query)
      )
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'TODO' ? -1 : 1
      return (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31')
    })

  const addChore = (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    repository.saveChore({
      id: newId(),
      title: title.trim(),
      assignee: assignee.trim(),
      due,
      recurrence,
      status: 'TODO',
    })
    setTitle('')
  }

  const shopping = data.shoppingItems.filter(
    (item) => !query || item.title.toLowerCase().includes(query),
  )

  return (
    <div className="family-panel chores-panel">
      <div className="family-summary-row">
        <span className="summary-pill">Открытых дел: {openChores.length}</span>
        <span className="summary-pill">Сегодня: {todayChores.length}</span>
        <span className={overdueChores.length > 0 ? 'summary-pill deadline--overdue' : 'summary-pill'}>
          Просрочено: {overdueChores.length}
        </span>
        <span className="summary-pill">В списке покупок: {openShopping}</span>
      </div>

      <section className="panel">
        <div className="panel__title">Ротация домашних дел</div>
        {rotation.length === 0 ? (
          <div className="panel__text">Назначьте дела участникам — здесь появится распределение.</div>
        ) : (
          <div className="rotation-list">
            {rotation.map(({ assignee: name, open }) => (
              <div className="rotation-item" key={name}>
                <span className="rotation-item__name">{name}</span>
                <span className="rotation-item__count">Открытых: {open}</span>
              </div>
            ))}
          </div>
        )}
        <div className="panel__text">
          Повторяющееся дело при выполнении переходит следующему участнику по ротации.
        </div>
      </section>

      <section className="panel">
        <div className="panel__title">Домашние дела</div>
        <Segmented label="Фильтр дел" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />
        {chores.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Дел не найдено.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('chore-title')?.focus()}
            >
              Создать дело
            </button>
          </div>
        ) : (
          <div className="record-list">
            {chores.map((chore) => {
              const urgency = FamilyEngine.choreUrgency(chore, today)
              const tone = urgency === 'overdue' ? 'overdue' : urgency === 'today' || urgency === 'soon' ? 'soon' : 'ok'
              return (
                <div className="record-row" key={chore.id}>
                  <div className="record-row__body">
                    <div className={chore.status === 'DONE' ? 'record-row__title is-done' : 'record-row__title'}>
                      {chore.title}
                    </div>
                    <div className="record-row__meta">
                      {chore.assignee || 'Без назначения'}
                      {chore.due && (
                        <>
                          {' · '}
                          <span className={chore.status === 'DONE' ? '' : `deadline deadline--${tone}`}>
                            до {dayMonth(chore.due)}
                          </span>
                        </>
                      )}
                      {chore.recurrence !== 'NONE' && ` · ${RECURRENCE_LABEL[chore.recurrence]}`}
                    </div>
                    {chore.status === 'DONE' && <span className="tag">Сделано</span>}
                  </div>
                  {chore.status === 'TODO' && (
                    <button
                      type="button"
                      className="button button--small"
                      onClick={() => repository.completeChore(chore.id)}
                    >
                      Готово
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label={`Удалить дело: ${chore.title}`}
                    onClick={() => repository.deleteChore(chore.id)}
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
        <div className="panel__title">Добавить дело</div>
        <form className="family-form" onSubmit={addChore}>
          <div className="row-fields">
            <Field label="Дело">
              <input
                id="chore-title"
                className="input"
                aria-label="Название дела"
                placeholder="Например, Вынести мусор"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="Кому">
              <input
                className="input"
                aria-label="Кому назначено дело"
                placeholder="Имя"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
              />
            </Field>
          </div>
          <div className="row-fields">
            <Field label="Срок">
              <input
                className="input"
                type="date"
                aria-label="Срок дела"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </Field>
            <Field label="Повторение">
              <select
                className="input"
                aria-label="Повторение дела"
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
          <button type="submit" className="button button--primary button--wide">
            Добавить дело
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel__title">Список покупок</div>
        <QuickAdd
          label="Что купить"
          placeholder="Добавить покупку"
          submitLabel="Добавить покупку"
          inputId="shopping-add"
          onAdd={(value) => repository.saveShoppingItem({ id: newId(), title: value, done: false })}
        />
        {shopping.length === 0 ? (
          <div className="empty empty--inline">
            <div className="empty__text">Список покупок пуст.</div>
            <button
              type="button"
              className="button button--small"
              onClick={() => document.getElementById('shopping-add')?.focus()}
            >
              Внести покупку
            </button>
          </div>
        ) : (
          <div className="shopping-list">
            {shopping.map((item) => (
              <div className="shopping-item" key={item.id}>
                <label className="shopping-item__check">
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={item.done ? `Вернуть в покупки: ${item.title}` : `Купить: ${item.title}`}
                    onChange={() =>
                      repository.saveShoppingItem({ ...item, done: !item.done })
                    }
                  />
                  <span className={item.done ? 'is-done' : ''}>{item.title}</span>
                </label>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  aria-label={`Удалить покупку: ${item.title}`}
                  onClick={() => repository.deleteShoppingItem(item.id)}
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
