import { expect, type Locator, type Page } from '@playwright/test'

/** A fixed weekday morning, so plans and time slots in tests do not depend on the real clock. */
export const MORNING = new Date('2026-11-09T08:00:00+03:00')

export async function openApp(page: Page, time: Date = MORNING) {
  await page.clock.install({ time })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
}

/** Type a title into the quick-add field and press Enter. */
export async function quickAdd(page: Page, title: string) {
  let input = page.getByLabel('Новая задача', { exact: true })
  if ((await input.count()) === 0) {
    await page.locator('#day-add-toggle').click()
    input = page.getByLabel('Новая задача', { exact: true })
  }
  await input.fill(title)
  await input.press('Enter')
  await expect(input).toHaveValue('')
}

export async function openUnscheduledTask(page: Page, title: string): Promise<Locator> {
  const row = page
    .getByRole('region', { name: 'Задачи дня без времени' })
    .getByRole('button', { name: new RegExp(`^${escapeRegExp(title)}`) })
  await row.click()
  const sheet = page.getByRole('dialog', { name: title, exact: true })
  await expect(sheet).toBeVisible()
  return sheet
}

export interface TaskEdits {
  importance?: string
  horizon?: string
  due?: string
  scheduledDate?: string
  start?: string
  minutes?: number
}

/** Change fields of the task whose sheet is open and save it. */
export async function editTask(page: Page, sheet: Locator, edits: TaskEdits) {
  if (edits.importance) {
    await sheet.getByRole('radiogroup', { name: 'Важность' }).getByRole('radio', { name: edits.importance, exact: true }).click()
  }
  if (edits.horizon) {
    await sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: edits.horizon, exact: true }).click()
  }
  if (edits.due) await sheet.getByLabel('Срок').fill(edits.due)
  if (edits.scheduledDate || edits.start) {
    const toggle = sheet.getByRole('switch')
    if (!(await toggle.isChecked())) await toggle.check()
  }
  if (edits.scheduledDate) await sheet.getByLabel('Дата в сетке').fill(edits.scheduledDate)
  if (edits.start) await sheet.getByLabel('Начало').fill(edits.start)
  if (edits.minutes !== undefined) await sheet.getByLabel('Минут').fill(String(edits.minutes))
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Задача сохранена')
}

export async function addTask(
  page: Page,
  {
    title,
    start,
    minutes,
    importance,
    horizon,
    due,
  }: {
    title: string
    start?: string
    minutes?: number
    importance?: string
    horizon?: string
    due?: string
  },
) {
  await quickAdd(page, title)
  if (!start && minutes === undefined && !importance && !horizon && !due) return
  const sheet = await openUnscheduledTask(page, title)
  await editTask(page, sheet, { importance, start, minutes, horizon, due })
}

export function card(page: Page, title: string) {
  return page.getByTestId('timeline').getByRole('button', { name: new RegExp(`^${escapeRegExp(title)},`) })
}

export async function openTab(page: Page, name: string) {
  if (name === 'Шаблоны' || name === 'Настройки') {
    await page.getByRole('button', { name: 'Меню', exact: true }).click()
    await page.getByRole('dialog', { name: 'Меню' }).getByRole('button', { name, exact: true }).click()
    return
  }
  await page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name, exact: true }).click()
}

/** Waits until the latest state containing the marker reaches IndexedDB before reloading. */
export async function waitForSaved(page: Page, fragment: string) {
  await expect
    .poll(async () => {
      const saved = await page.evaluate(async () => {
        return await new Promise<string | null>((resolve, reject) => {
          const request = indexedDB.open('tania-plan', 1)
          request.onupgradeneeded = () => request.result.createObjectStore('documents')
          request.onsuccess = () => {
            const db = request.result
            const get = db.transaction('documents', 'readonly').objectStore('documents').get('planner')
            get.onsuccess = () => {
              db.close()
              resolve(typeof get.result === 'string' ? get.result : null)
            }
            get.onerror = () => {
              db.close()
              reject(get.error)
            }
          }
          request.onerror = () => reject(request.error)
        })
      })
      return saved !== null && saved.includes(fragment)
    })
    .toBe(true)
}

export async function openPeriods(
  page: Page,
  horizon: 'День' | 'Неделя' | 'Месяц' | 'Год' = 'Неделя',
) {
  await openTab(page, 'День')
  const strip = page.getByRole('radiogroup', { name: 'Горизонт' })
  const radio = strip.getByRole('radio', { name: horizon, exact: true })
  const panel = page.locator('.periods-panel')
  const isOpen = (await panel.count()) > 0
  const isActive = (await radio.getAttribute('aria-checked')) === 'true'
  if (!isOpen || !isActive) await radio.click()
  await expect(panel).toBeVisible()
}

export async function openMode(
  page: Page,
  section: 'Баланс энергии' | 'Тренинг' | 'Семья' | 'Статистика' = 'Баланс энергии',
) {
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: section, exact: true }).click()
  await expect(page.getByRole('button', { name: 'К разделам прогресса', exact: true })).toBeVisible()
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}


/** Swipe across the app header using real touch events, like a finger on a phone. */
export async function swipeTabs(page: Page, direction: 'left' | 'right') {
  const width = page.viewportSize()?.width ?? 412
  const y = 22
  const fromX = direction === 'left' ? width * 0.72 : width * 0.28
  const toX = direction === 'left' ? width * 0.28 : width * 0.72
  const middleX = (fromX + toX) / 2
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: middleX, y }],
  })
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: toX, y }] })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await client.detach()
}
