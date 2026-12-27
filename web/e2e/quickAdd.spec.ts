import { expect, test, type Page } from '@playwright/test'
import { addTask, card, editTask, openApp, openTab, openUnscheduledTask, quickAdd } from './helpers'

async function openPeriods(page: Page, horizon: 'День' | 'Неделя' | 'Месяц' | 'Год') {
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: horizon, exact: true }).click()
}

test('новая задача создаётся вводом одного названия', async ({ page }) => {
  await openApp(page)
  const input = page.getByLabel('Новая задача')
  await input.fill('Позвонить маме')
  await input.press('Enter')

  await expect(input).toHaveValue('')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toContainText('Позвонить маме')
})

test('при быстром добавлении задачи не выбирают горизонт', async ({ page }) => {
  await openApp(page)
  const input = page.getByLabel('Новая задача')
  await input.fill('Позвонить маме')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('radiogroup', { name: 'Горизонт' })).toHaveCount(0)

  await input.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('новая задача сразу видна в текущем дне без времени', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Купить хлеб')

  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toContainText('Купить хлеб')
  await expect(card(page, 'Купить хлеб')).toHaveCount(0)
})

test('срок новой задачи равен открытой дате', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')
  await sheet.locator('summary').click()

  await expect(sheet).toContainText('9 ноября 2026')
})

test('задача, добавленная на вкладке «Неделя», записывается в неделю', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  await quickAdd(page, 'Отчёт')

  const list = page.getByRole('region', { name: 'Задачи недели' })
  await expect(list).toContainText('Отчёт')
  await list.getByRole('button', { name: /^Отчёт/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Отчёт' })
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true })).toHaveAttribute('aria-checked', 'true')
})

test('задача, добавленная на вкладке «Месяц», записывается в месяц', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')
  await quickAdd(page, 'Книга')

  const list = page.getByRole('region', { name: 'Задачи месяца' })
  await expect(list).toContainText('Книга')
  await list.getByRole('button', { name: /^Книга/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Книга' })
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Месяц', exact: true })).toHaveAttribute('aria-checked', 'true')
})

test('задача, добавленная на вкладке «Год», записывается в год', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Год')
  await quickAdd(page, 'Отпуск')

  const list = page.getByRole('region', { name: 'Задачи года' })
  await expect(list).toContainText('Отпуск')
  await list.getByRole('button', { name: /^Отпуск/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Отпуск' })
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Год', exact: true })).toHaveAttribute('aria-checked', 'true')
})

test('задача, добавленная на «Периоды → День», записывается в день', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'День')
  await quickAdd(page, 'Зарядка')

  const tiles = page.getByRole('region', { name: 'Задачи дня' })
  await expect(tiles.getByRole('button', { name: /^Зарядка/ })).toBeVisible()
  await tiles.getByRole('button', { name: /^Зарядка/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Зарядка' })
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'День', exact: true })).toHaveAttribute('aria-checked', 'true')
})

test('нажатие на добавленную задачу открывает её настройки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await expect(sheet.getByLabel('Название')).toHaveValue('Позвонить')
  await expect(sheet.getByLabel('Срок')).toBeVisible()
  await expect(sheet.getByRole('radiogroup', { name: 'Важность' })).toBeVisible()
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' })).toBeVisible()
  await expect(sheet.getByRole('switch')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Сохранить' })).toBeVisible()
})

test('время и длительность задаются в уже добавленной задаче', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Зарядка')
  const sheet = await openUnscheduledTask(page, 'Зарядка')
  await editTask(page, sheet, { start: '09:00', minutes: 20 })

  await expect(sheet.getByLabel('Начало')).toHaveValue('09:00')
  await expect(sheet.getByLabel('Минут')).toHaveValue('20')
  await sheet.getByRole('button', { name: 'Закрыть' }).click()
  await expect(card(page, 'Зарядка')).toContainText('09:00–09:20')
})

test('подзадача добавляется одним названием', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Утро', start: '07:00', minutes: 60 })
  await card(page, 'Утро').click()
  const sheet = page.getByRole('dialog', { name: 'Утро' })
  await sheet.getByRole('button', { name: 'Подзадача' }).click()

  const input = sheet.getByLabel('Новая подзадача')
  await input.fill('Душ')
  await input.press('Enter')

  await expect(input).toHaveValue('')
  await expect(sheet.getByRole('button', { name: /Душ/ })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Новая подзадача' })).toHaveCount(0)
})

test('пустое название не добавляет задачу', async ({ page }) => {
  await openApp(page)
  const input = page.getByLabel('Новая задача')
  await input.fill('   ')
  await input.press('Enter')

  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
