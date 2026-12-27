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
  const input = page.getByLabel('Новая задача')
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

/** Change fields of the task whose detail sheet is already open. */
export async function editTask(page: Page, sheet: Locator, edits: TaskEdits) {
  await sheet.getByRole('button', { name: 'Изменить' }).click()
  const form = page.getByRole('dialog', { name: 'Изменить задачу' })
  await expect(form).toBeVisible()
  if (edits.importance) {
    await form.getByRole('radiogroup', { name: 'Важность' }).getByRole('radio', { name: edits.importance, exact: true }).click()
  }
  if (edits.horizon) {
    await form.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: edits.horizon, exact: true }).click()
  }
  if (edits.due) await form.getByLabel('Срок').fill(edits.due)
  if (edits.scheduledDate || edits.start) {
    const toggle = form.getByRole('switch')
    if (!(await toggle.isChecked())) await toggle.check()
  }
  if (edits.scheduledDate) await form.getByLabel('Дата в сетке').fill(edits.scheduledDate)
  if (edits.start) await form.getByLabel('Начало').fill(edits.start)
  if (edits.minutes !== undefined) await form.getByLabel('Минут').fill(String(edits.minutes))
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toBeHidden()
}

export async function addTask(
  page: Page,
  { title, start, minutes, importance }: { title: string; start?: string; minutes?: number; importance?: string },
) {
  await quickAdd(page, title)
  if (!start && minutes === undefined && !importance) return
  const sheet = await openUnscheduledTask(page, title)
  await editTask(page, sheet, { importance, start, minutes })
  await sheet.getByRole('button', { name: 'Закрыть' }).click()
  await expect(sheet).toBeHidden()
}

export function card(page: Page, title: string) {
  return page.getByTestId('timeline').getByRole('button', { name: new RegExp(`^${escapeRegExp(title)},`) })
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name }).click()
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
