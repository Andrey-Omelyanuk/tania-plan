import { useEffect, useRef, useState } from 'react'
import {
  formatMinuteOfDay,
  plusDays,
  type LocalDate,
  type PlannerSettings,
  type ProgressMode,
  type ThemeMode,
} from '../../domain'
import type { PlannerData } from '../../data/plannerData'
import { DateNav, Segmented } from '../components'
import { parseTime, periodLabel } from '../format'
import { Download, Upload } from '../icons'

export function SettingsScreen({
  date,
  today,
  data,
  onDateChange,
  onSettingsChange,
  onSetDayOverride,
  onClearDayOverride,
  onExport,
  onImport,
}: {
  date: LocalDate
  today: LocalDate
  data: PlannerData
  onDateChange: (date: LocalDate) => void
  onSettingsChange: (settings: PlannerSettings) => void
  onSetDayOverride: (date: LocalDate, wake: number, sleep: number) => void
  onClearDayOverride: (date: LocalDate) => void
  onExport: () => void
  onImport: (file: File) => void
}) {
  const { settings } = data
  const override = data.dayOverrides.find((o) => o.date === date)
  const [overrideWake, setOverrideWake] = useState('')
  const [overrideSleep, setOverrideSleep] = useState('')
  const [overrideError, setOverrideError] = useState<string | null>(null)
  const [routineError, setRoutineError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setOverrideWake(formatMinuteOfDay(override?.wakeMinute ?? settings.wakeMinute))
    setOverrideSleep(formatMinuteOfDay(override?.sleepMinute ?? settings.sleepMinute))
    setOverrideError(null)
  }, [date, override, settings.wakeMinute, settings.sleepMinute])

  const changeRoutine = (field: 'wakeMinute' | 'sleepMinute', text: string) => {
    const minute = parseTime(text)
    if (minute === null) return
    const next = { ...settings, [field]: minute }
    if (next.wakeMinute >= next.sleepMinute) {
      setRoutineError('Подъём должен быть раньше отбоя')
      return
    }
    setRoutineError(null)
    onSettingsChange(next)
  }

  return (
    <div className="screen">
      <header className="screen__header">
        <h1 className="screen__title">Настройки</h1>
      </header>

      <section className="panel">
        <div className="panel__title">Распорядок дня</div>
        <div className="row-fields">
          <label className="field">
            <span className="field__label">Подъём</span>
            <input
              className="input"
              type="time"
              aria-label="Время подъёма"
              value={formatMinuteOfDay(settings.wakeMinute)}
              onChange={(e) => changeRoutine('wakeMinute', e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">Отбой</span>
            <input
              className="input"
              type="time"
              aria-label="Время отбоя"
              value={formatMinuteOfDay(settings.sleepMinute)}
              onChange={(e) => changeRoutine('sleepMinute', e.target.value)}
            />
          </label>
        </div>
        {routineError && <div className="field__error">{routineError}</div>}
      </section>

      <section className="panel">
        <div className="panel__title">Отдельный день</div>
        <DateNav
          label={periodLabel(date, 'DAY', today)}
          onPrevious={() => onDateChange(plusDays(date, -1))}
          onNext={() => onDateChange(plusDays(date, 1))}
        />
        <div className="panel__text">Своё время подъёма и отбоя только для этого дня.</div>
        <div className="row-fields">
          <label className="field">
            <span className="field__label">Подъём</span>
            <input
              className="input"
              type="time"
              aria-label="Подъём в этот день"
              value={overrideWake}
              onChange={(e) => setOverrideWake(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">Отбой</span>
            <input
              className="input"
              type="time"
              aria-label="Отбой в этот день"
              value={overrideSleep}
              onChange={(e) => setOverrideSleep(e.target.value)}
            />
          </label>
        </div>
        <div className="button-row">
          <button
            className="button button--primary"
            onClick={() => {
              const wake = parseTime(overrideWake)
              const sleep = parseTime(overrideSleep)
              if (wake === null || sleep === null) setOverrideError('Укажите время подъёма и отбоя')
              else if (wake >= sleep) setOverrideError('Подъём должен быть раньше отбоя')
              else {
                setOverrideError(null)
                onSetDayOverride(date, wake, sleep)
              }
            }}
          >
            Сохранить для дня
          </button>
          {override && (
            <button className="button" onClick={() => onClearDayOverride(date)}>
              Как обычно
            </button>
          )}
        </div>
        {overrideError && <div className="field__error">{overrideError}</div>}
      </section>

      <section className="panel">
        <div className="panel__title">Процент выполнения</div>
        <Segmented<ProgressMode>
          label="Расчёт процента"
          options={[
            ['BY_COMPLETION', 'По выполненным'],
            ['BY_TIME', 'По времени'],
          ]}
          value={settings.progressMode}
          onChange={(progressMode) => onSettingsChange({ ...settings, progressMode })}
        />
        <div className="panel__text">
          {settings.progressMode === 'BY_COMPLETION'
            ? 'Доля выполненных подзадач.'
            : 'Отработанное время к плановому, не больше 100%.'}
        </div>
      </section>

      <section className="panel">
        <div className="panel__title">Тема</div>
        <Segmented<ThemeMode>
          label="Тема"
          options={[
            ['SYSTEM', 'Как в системе'],
            ['LIGHT', 'Светлая'],
            ['DARK', 'Тёмная'],
          ]}
          value={settings.themeMode}
          onChange={(themeMode) => onSettingsChange({ ...settings, themeMode })}
        />
      </section>

      <section className="panel">
        <div className="panel__title">Данные</div>
        <div className="panel__text">
          Всё хранится только на этом устройстве. Сохраните копию в файл, чтобы перенести данные или не потерять их
          при очистке браузера.
        </div>
        <div className="button-row">
          <button className="button" onClick={onExport}>
            <Download size={18} /> Сохранить в файл
          </button>
          <button className="button" onClick={() => fileInput.current?.click()}>
            <Upload size={18} /> Загрузить из файла
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          data-testid="import-file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) onImport(file)
          }}
        />
      </section>
    </div>
  )
}
