import { expect, type Page } from '@playwright/test'

/** A fixed weekday morning, so plans and time slots in tests do not depend on the real clock. */
export const MORNING = new Date('2026-11-09T08:00:00+03:00')

export async function openApp(page: Page, time: Date = MORNING) {
  await page.clock.install({ time })
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
}

export async function addTask(
  page: Page,
  { title, start, minutes, importance }: { title: string; start?: string; minutes?: number; importance?: string },
) {
  await page.getByRole('button', { name: 'Добавить задачу' }).click()
  const form = page.getByRole('dialog', { name: /Новая/ })
  await form.getByLabel('Название').fill(title)
  if (importance) await form.getByRole('radio', { name: importance, exact: true }).click()
  if (start) await form.getByLabel('Начало').fill(start)
  if (minutes) await form.getByLabel('Минут').fill(String(minutes))
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toBeHidden()
}

export function card(page: Page, title: string) {
  return page.getByTestId('timeline').getByRole('button', { name: new RegExp(`^${title},`) })
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name }).click()
}
