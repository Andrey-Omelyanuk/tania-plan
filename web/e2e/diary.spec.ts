import { expect, test, type Page } from '@playwright/test'
import { openApp, openMode, openTab, waitForSaved } from './helpers'

async function openDiary(page: Page) {
  await openMode(page, 'Дневник прогресса')
}

const table = (page: Page) => page.getByRole('table', { name: 'Дневник прогресса' })
const row = (page: Page, date: string) => table(page).locator(`tr[data-date="${date}"]`)

async function enterDay(page: Page, date: string, label: string, expenditure: string, intake: string) {
  const day = row(page, date)
  await day.getByLabel(`Расход калорий за ${label}`).fill(expenditure)
  await day.getByLabel(`Приход калорий за ${label}`).fill(intake)
}

test('в статистике есть вкладка «Дневник прогресса»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  const sections = page.getByRole('radiogroup', { name: 'Раздел прогресса' })
  await expect(sections.getByRole('radio', { name: 'Статистика', exact: true })).toBeVisible()
  await sections.getByRole('radio', { name: 'Дневник прогресса', exact: true }).click()

  await expect(table(page)).toBeVisible()
  await expect(table(page).locator('thead')).toContainText('Дата')
  await expect(table(page).locator('thead')).toContainText('Расход')
  await expect(table(page).locator('thead')).toContainText('Приход')
  await expect(table(page).locator('thead')).toContainText('Баланс')
  await expect(table(page).locator('thead')).toContainText('Комментарий')
  await expect(page.getByText('Общий баланс')).toBeVisible()
  await expect(page.getByRole('button', { name: /За период/ })).toBeVisible()
  await expect(page.getByText('За 7 дней')).toHaveCount(0)
})

test('в дневнике вместо «За 7 дней» показан «За период»', async ({ page }) => {
  await openApp(page)
  await openDiary(page)

  await expect(page.getByRole('button', { name: /За период/ })).toBeVisible()
  await expect(page.getByText('За 7 дней')).toHaveCount(0)
})

test('дневник показывает даты сверху вниз от прошлого к сегодняшнему', async ({ page }) => {
  await openApp(page)
  await openDiary(page)

  const rows = table(page).locator('tbody tr')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toHaveAttribute('data-date', '2026-11-07')
  await expect(rows.nth(1)).toHaveAttribute('data-date', '2026-11-08')
  await expect(rows.nth(2)).toHaveAttribute('data-date', '2026-11-09')
})

test('дневник начинает историю с двух дней до сегодняшнего', async ({ page }) => {
  await openApp(page, new Date('2026-12-27T08:00:00+03:00'))
  await openDiary(page)

  const rows = table(page).locator('tbody tr')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toHaveAttribute('data-date', '2026-12-25')
  await expect(rows.nth(1)).toHaveAttribute('data-date', '2026-12-26')
  await expect(rows.nth(2)).toHaveAttribute('data-date', '2026-12-27')
})

test('дата в дневнике показана как день.месяц над годом', async ({ page }) => {
  await openApp(page, new Date('2026-12-27T08:00:00+03:00'))
  await openDiary(page)

  await expect(table(page).locator('.diary__date-top')).toHaveText(['25.12', '26.12', '27.12'])
  await expect(table(page).locator('.diary__date-year')).toHaveText(['2026', '2026', '2026'])
})

test('дневник считает баланс как приход минус 1273 и расход', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('500')
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2000')

  await expect(today.locator('.diary__balance')).toHaveText('227')
  await expect(page.getByTestId('diary-total')).toHaveText('227')
  await expect(page.getByTestId('diary-period')).toHaveText('227')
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
  await waitForSaved(page, 'Хороший день')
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
  await waitForSaved(page, 'Хороший день')

  await page.reload()
  await openDiary(page)
  const reloaded = row(page, '2026-11-09')
  await expect(reloaded.getByLabel('Расход калорий за 9 ноября 2026')).toHaveValue('500')
  await expect(reloaded.getByLabel('Приход калорий за 9 ноября 2026')).toHaveValue('2000')
  await expect(reloaded.getByLabel('Комментарий за 9 ноября 2026')).toHaveValue('Хороший день')
  await expect(reloaded.locator('.diary__balance')).toHaveText('227')
  await expect(page.getByTestId('diary-total')).toHaveText('227')
  await expect(page.getByTestId('diary-period')).toHaveText('227')
})

test('без выбранных дат баланс за период считается за последние 7 дней', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  await enterDay(page, '2026-11-09', '9 ноября 2026', '500', '2000')

  await page.getByRole('button', { name: /За период/ }).click()
  const dialog = page.getByRole('dialog', { name: 'За период' })
  await expect(dialog.getByLabel('От')).toHaveValue('')
  await expect(dialog.getByLabel('До')).toHaveValue('')
  await dialog.getByRole('button', { name: 'Применить' }).click()

  await expect(page.getByTestId('diary-period')).toHaveText('227')
})

test('нажатие на «За период» открывает выбор дат от и до', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  await page.getByRole('button', { name: /За период/ }).click()

  const dialog = page.getByRole('dialog', { name: 'За период' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('От')).toBeVisible()
  await expect(dialog.getByLabel('До')).toBeVisible()
})

test('выбранный период меняет баланс за период', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  await enterDay(page, '2026-11-09', '9 ноября 2026', '500', '2000')
  await waitForSaved(page, '"expenditure": 500')

  await page.clock.setFixedTime(new Date('2026-11-15T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  await enterDay(page, '2026-11-15', '15 ноября 2026', '200', '1500')
  await expect(page.getByTestId('diary-period')).toHaveText('254')
  await waitForSaved(page, '"expenditure": 200')

  await page.clock.setFixedTime(new Date('2026-11-17T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  await enterDay(page, '2026-11-17', '17 ноября 2026', '300', '1000')
  await expect(page.getByTestId('diary-total')).toHaveText('-319')
  await expect(page.getByTestId('diary-period')).toHaveText('-546')

  await page.getByRole('button', { name: /За период/ }).click()
  const dialog = page.getByRole('dialog', { name: 'За период' })
  await dialog.getByLabel('От').fill('2026-11-09')
  await dialog.getByLabel('До').fill('2026-11-15')
  await dialog.getByRole('button', { name: 'Применить' }).click()

  await expect(page.getByTestId('diary-period')).toHaveText('254')
  await expect(row(page, '2026-11-09').locator('.diary__balance')).toHaveText('227')

  await page.getByRole('button', { name: /За период/ }).click()
  const reset = page.getByRole('dialog', { name: 'За период' })
  await reset.getByRole('button', { name: 'Последние 7 дней' }).click()
  await reset.getByRole('button', { name: 'Применить' }).click()
  await expect(page.getByTestId('diary-period')).toHaveText('-546')
})

test('дневник показывает общий баланс и баланс за период', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  await enterDay(page, '2026-11-09', '9 ноября 2026', '500', '2000')
  await waitForSaved(page, '"expenditure": 500')

  await page.clock.setFixedTime(new Date('2026-11-15T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  await enterDay(page, '2026-11-15', '15 ноября 2026', '200', '1500')
  await expect(page.getByTestId('diary-total')).toHaveText('254')
  await expect(page.getByTestId('diary-period')).toHaveText('254')
  await waitForSaved(page, '"expenditure": 200')

  await page.clock.setFixedTime(new Date('2026-11-17T08:00:00+03:00'))
  await page.reload()
  await openDiary(page)
  await enterDay(page, '2026-11-17', '17 ноября 2026', '300', '1000')
  await expect(page.getByTestId('diary-total')).toHaveText('-319')
  await expect(page.getByTestId('diary-period')).toHaveText('-546')
  await expect(row(page, '2026-11-09').locator('.diary__balance')).toHaveText('227')
})

test('цвет ячеек расхода и прихода зависит от порога', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')
  const expense = today.locator('td').nth(1)
  const intake = today.locator('td').nth(2)

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('699')
  await expect(expense).toHaveClass(/diary__cell--red/)
  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('701')
  await expect(expense).toHaveClass(/diary__cell--green/)

  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2301')
  await expect(intake).toHaveClass(/diary__cell--red/)
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2299')
  await expect(intake).toHaveClass(/diary__cell--green/)
})

test('баланс и период подсвечиваются по значению', async ({ page }) => {
  await openApp(page)
  await openDiary(page)
  const today = row(page, '2026-11-09')
  const balance = today.locator('.diary__balance')
  const period = page.getByRole('button', { name: /За период/ })

  await today.getByLabel('Расход калорий за 9 ноября 2026').fill('200')
  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('2500')
  await expect(balance).toHaveText('1027')
  await expect(balance).toHaveClass(/diary__balance--red/)
  await expect(period).toHaveClass(/diary__total--red/)

  await today.getByLabel('Приход калорий за 9 ноября 2026').fill('1000')
  await expect(balance).toHaveText('-473')
  await expect(balance).toHaveClass(/diary__balance--green/)
  await expect(period).toHaveClass(/diary__total--green/)
})

test('дневник помещается по ширине на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await openApp(page)
  await openDiary(page)
  const fits = await page.locator('.diary__table-wrap').evaluate((el) => el.scrollWidth <= el.clientWidth)

  expect(fits).toBe(true)
  await expect(table(page).locator('thead')).toContainText('Комментарий')
})
