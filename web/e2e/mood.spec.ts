import { expect, test, type Page } from '@playwright/test'
import { openApp, openTab, waitForSaved } from './helpers'

async function openMonth(page: Page) {
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Месяц', exact: true }).click()
}

const month = (page: Page) => page.getByRole('group', { name: 'Календарь месяца' })
const dayCell = (page: Page, label: string) => month(page).getByRole('button', { name: new RegExp(`^${label},`) })
const picker = (page: Page) => page.getByRole('group', { name: 'Настроение дня' })

async function selectDay(page: Page, label = '11 ноября') {
  await dayCell(page, label).click()
  await expect(picker(page)).toBeVisible()
}

test('в календаре месяца на «Периодах» день можно отметить смайликом', async ({ page }) => {
  await openApp(page)
  await openMonth(page)
  await selectDay(page)

  for (const name of ['Сердце', 'Радость', 'Грусть', 'Огонь']) {
    await expect(picker(page).getByRole('button', { name, exact: true })).toBeVisible()
  }
  await picker(page).getByRole('button', { name: 'Радость', exact: true }).click()

  await expect(picker(page).getByRole('button', { name: 'Радость', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('выбранный смайлик виден в клетке дня', async ({ page }) => {
  await openApp(page)
  await openMonth(page)
  await selectDay(page)
  await picker(page).getByRole('button', { name: 'Радость', exact: true }).click()

  await expect(dayCell(page, '11 ноября').getByTestId('calendar-mood')).toHaveText('😊')
})

test('у дня может быть только один смайлик', async ({ page }) => {
  await openApp(page)
  await openMonth(page)
  await selectDay(page)
  await picker(page).getByRole('button', { name: 'Радость', exact: true }).click()
  await picker(page).getByRole('button', { name: 'Грусть', exact: true }).click()

  await expect(picker(page).getByRole('button', { name: 'Радость', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(picker(page).getByRole('button', { name: 'Грусть', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(dayCell(page, '11 ноября').getByTestId('calendar-mood')).toHaveText('😢')
})

test('повторное нажатие на смайлик снимает отметку', async ({ page }) => {
  await openApp(page)
  await openMonth(page)
  await selectDay(page)
  await picker(page).getByRole('button', { name: 'Сердце', exact: true }).click()
  await expect(dayCell(page, '11 ноября').getByTestId('calendar-mood')).toHaveText('❤️')

  await picker(page).getByRole('button', { name: 'Сердце', exact: true }).click()

  await expect(picker(page).getByRole('button', { name: 'Сердце', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(dayCell(page, '11 ноября').getByTestId('calendar-mood')).toHaveCount(0)
})

test('смайлик дня сохраняется после перезагрузки', async ({ page }) => {
  await openApp(page)
  await openMonth(page)
  await selectDay(page)
  await picker(page).getByRole('button', { name: 'Сердце', exact: true }).click()
  await waitForSaved(page, '"mood": "LOVE"')

  await page.reload()
  await openMonth(page)

  await expect(dayCell(page, '11 ноября').getByTestId('calendar-mood')).toHaveText('❤️')
  await selectDay(page)
  await expect(picker(page).getByRole('button', { name: 'Сердце', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
