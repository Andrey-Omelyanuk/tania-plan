import { expect, test, type Page } from '@playwright/test'
import { openApp, openTab } from './helpers'

async function openDiary(page: Page) {
  await openTab(page, 'Статистика')
  await page.getByRole('radiogroup', { name: 'Раздел статистики' }).getByRole('radio', { name: 'Дневник прогресса', exact: true }).click()
}

const table = (page: Page) => page.getByRole('table', { name: 'Дневник прогресса' })
const row = (page: Page, date: string) => table(page).locator(`tr[data-date="${date}"]`)

test('в статистике есть вкладка «Дневник прогресса»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Статистика')
  const sections = page.getByRole('radiogroup', { name: 'Раздел статистики' })
  await expect(sections.getByRole('radio', { name: 'Статистика', exact: true })).toBeVisible()
  await sections.getByRole('radio', { name: 'Дневник прогресса', exact: true }).click()

  await expect(table(page)).toBeVisible()
  await expect(table(page).locator('thead')).toContainText('Дата')
  await expect(table(page).locator('thead')).toContainText('Расход')
  await expect(table(page).locator('thead')).toContainText('Приход')
  await expect(table(page).locator('thead')).toContainText('Баланс')
  await expect(table(page).locator('thead')).toContainText('Комментарий')
  await expect(page.getByText('Общий баланс')).toBeVisible()
  await expect(page.getByText('За 7 дней')).toBeVisible()
})

test('дневник показывает сегодняшнюю дату первой строкой', async ({ page }) => {
  await openApp(page)
  await openDiary(page)

  const rows = table(page).locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toHaveAttribute('data-date', '2026-11-09')
  await expect(rows.first()).toContainText('9 ноября 2026')
})

test('дневник считает баланс как приход минус 1273 и расход', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('500')
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2000')

  await expect(today.locator('.diary__balance')).toHaveText('227')
  await expect(page.getByTestId('diary-total')).toHaveText('227')
  await expect(page.getByTestId('diary-week')).toHaveText('227')
})

test('без прихода или расхода баланс не показывается', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')

  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2000')
  await expect(today.locator('.diary__balance')).toHaveText('')
  await expect(page.getByTestId('diary-total')).toHaveText('')

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('500')
  await expect(today.locator('.diary__balance')).toHaveText('227')

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('')
  await expect(today.locator('.diary__balance')).toHaveText('')
})

test('в дневнике можно оставить комментарий', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const comment = row(page, '2026-11-09').getByLabel('Комментарий за 9 ноября 2026')

  await comment.fill('Хороший день')
  await expect(comment).toHaveValue('Хороший день')
  await page.reload()
  await openDiary(page)
  await expect(row(page, '2026-11-09').getByLabel('Комментарий за 9 ноября 2026')).toHaveValue('Хороший день')
})

test('записи дневника сохраняются после перезагрузки', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')
  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('500')
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2000')
  await today.getByLabel('Комментарий за 9 ноября 2026').fill('Хороший день')
  await expect(today.locator('.diary__balance')).toHaveText('227')

  await page.reload()
  await openDiary(page)
  const reloaded = row(page, '2026-11-09')
  await expect(reloaded.getByLabel('Расход калорий за 9 ноября 2026')).toHaveValue('500')
  await expect(reloaded.getByLabel('Приход калорий за 9 ноября 2026')).toHaveValue('2000')
  await expect(reloaded.getByLabel('Комментарий за 9 ноября 2026')).toHaveValue('Хороший день')
  await expect(reloaded.locator('.diary__balance')).toHaveText('227')
  await expect(page.getByTestId('diary-total')).toHaveText('227')
  await expect(page.getByTestId('diary-week')).toHaveText('227')
})

test('дневник показывает общий баланс и баланс за 7 дней', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  let today = row(page, '2026-11-09')
  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('500')
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2000')

  await page.clock.setFixedTime(new Date('2026-11-15T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  today = row(page, '2026-11-15')
  await today.getByLabel('Расход калорий за 15 ноября 2026').fill('200')
  await today.getByLabel('Приход калорий за 15 ноября 2026').fill('1500')
  await expect(page.getByTestId('diary-total')).toHaveText('254')
  await expect(page.getByTestId('diary-week')).toHaveText('254')

  await page.clock.setFixedTime(new Date('2026-11-17T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  today = row(page, '2026-11-17')
  await today.getByLabel('Расход калорий за 17 ноября 2026').fill('300')
  await today.getByLabel('Приход калорий за 17 ноября 2026').fill('1000')

  await expect(page.getByTestId('diary-total')).toHaveText('-319')
  await expect(page.getByTestId('diary-week')).toHaveText('-546')
  await expect(row(page, '2026-11-09').locator('.diary__balance')).toHaveText('227')
})
