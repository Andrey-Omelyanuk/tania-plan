import { useEffect, useState } from 'react'
import { Field, Sheet } from '../components'

const QUICK_MINUTES = [15, 30, 45, 60, 90]

export function ManualTimeDialog({
  taskTitle,
  onClose,
  onConfirm,
}: {
  taskTitle: string
  onClose: () => void
  onConfirm: (minutes: number) => void
}) {
  const [text, setText] = useState('30')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setText('30')
    setError(null)
  }, [taskTitle])

  const submit = () => {
    const minutes = Number(text)
    if (!Number.isInteger(minutes) || minutes <= 0) setError('Введите положительное число минут')
    else onConfirm(minutes)
  }
  return (
    <Sheet
      open
      title="Сколько времени заняло?"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button button--success" onClick={submit}>
            Выполнено
          </button>
        </>
      }
    >
      <p className="sheet__text">«{taskTitle}» не трекалась. Укажите затраченное время — за него начислятся баллы.</p>
      <Field label="Минут" error={error}>
        <input
          className="input"
          inputMode="numeric"
          // No autoFocus: on a tablet it raised the keyboard over the dialog; the quick chips cover common values.
          value={text}
          onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </Field>
      <div className="chips">
        {QUICK_MINUTES.map((m) => (
          <button key={m} className={String(m) === text ? 'chip is-active' : 'chip'} onClick={() => setText(String(m))}>
            {m}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export function TemplateNameDialog({
  defaultName,
  onClose,
  onSave,
}: {
  defaultName: string
  onClose: () => void
  onSave: (name: string) => void
}) {
  const [name, setName] = useState(defaultName)
  const submit = () => name.trim() && onSave(name.trim())
  return (
    <Sheet
      open
      title="Сохранить как шаблон"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            Отмена
          </button>
          <button className="button button--primary" onClick={submit} disabled={!name.trim()}>
            Сохранить
          </button>
        </>
      }
    >
      <p className="sheet__text">В шаблон попадут задача и все подзадачи с длительностями и важностью.</p>
      <Field label="Название шаблона">
        <input
          className="input"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
      </Field>
    </Sheet>
  )
}
