import { expect, test } from '@playwright/test'
import { addTask, card, openApp, openTab, openUnscheduledTask, quickAdd } from './helpers'

test('в открытой задаче поля названия, важности, горизонта и срока видны сразу', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await expect(sheet.getByLabel('Название')).toHaveValue('Позвонить')
  await expect(sheet.getByRole('radiogroup', { name: 'Важность' }).getByRole('radio', { name: 'Обычная', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'День', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.getByLabel('Срок')).toHaveValue('2026-11-09')
})

test('в открытой задаче без времени нет кнопок «Выполнено» и «Не выполнена»', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await expect(sheet.getByRole('button', { name: 'Выполнено', exact: true })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Не выполнена', exact: true })).toHaveCount(0)
})

test('изменение полей задачи сохраняется кнопкой «Сохранить»', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await openUnscheduledTask(page, 'Позвонить')
  const sheet = page.getByRole('dialog')

  await sheet.getByLabel('Название').fill('Отчёт')
  await sheet.getByRole('radiogroup', { name: 'Важность' }).getByRole('radio', { name: 'Важная', exact: true }).click()
  await sheet.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true }).click()
  await sheet.getByLabel('Срок').fill('2026-11-13')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()

  await expect(page.getByRole('status')).toHaveText('Задача сохранена')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true }).click()
  const row = page.getByRole('region', { name: 'Задачи недели' }).locator('.task-row')
  await expect(row).toContainText('Отчёт')
  await expect(row).toContainText('Неделя')
  await expect(row).toContainText('Дедлайн: через 4 дня')
  await expect(row).toHaveClass(/importance-important/)
})

test('после сохранения карточка задачи закрывается', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await openUnscheduledTask(page, 'Позвонить')
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toContainText('Позвонить')
})

test('изменение названия обновляет заголовок карточки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await openUnscheduledTask(page, 'Позвонить')
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Название').fill('Написать письмо')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toContainText('Написать письмо')
  await page.getByRole('region', { name: 'Задачи дня без времени' }).getByRole('button', { name: /^Написать письмо/ }).click()
  await expect(page.getByRole('dialog', { name: 'Написать письмо' })).toBeVisible()
})

test('«Начать трекинг» находится внизу карточки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  const track = (await sheet.getByRole('button', { name: 'Начать трекинг' }).boundingBox())!
  const save = (await sheet.getByRole('button', { name: 'Сохранить' }).boundingBox())!
  const action = (await sheet.getByRole('button', { name: 'Подзадача' }).boundingBox())!
  expect(track.y).toBeGreaterThan(save.y + save.height)
  expect(track.y).toBeGreaterThan(action.y + action.height)
})

test('после установки времени повторное открытие задачи скрывает параметры до «Изменить»', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '09:00', minutes: 30 })

  await card(page, 'Звонок').click()
  const sheet = page.getByRole('dialog', { name: 'Звонок' })
  await expect(sheet.getByRole('button', { name: 'Выполнено', exact: true })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Изменить', exact: true })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Не выполнена', exact: true })).toBeVisible()
  await expect(sheet.getByLabel('Название')).toHaveCount(0)
  await expect(sheet.getByRole('switch')).toHaveCount(0)
  await expect(sheet.getByLabel('Начало', { exact: true })).toHaveCount(0)
  await expect(sheet.getByLabel('Минут', { exact: true })).toHaveCount(0)

  await sheet.getByRole('button', { name: 'Изменить', exact: true }).click()
  await expect(sheet.getByRole('switch')).toBeChecked()
  await expect(sheet.getByLabel('Начало', { exact: true })).toHaveValue('09:00')
  await expect(sheet.getByLabel('Минут', { exact: true })).toHaveValue('30')
})

test('у задачи со временем в карточке остаются кнопки «Выполнено» и «Не выполнена»', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '12:00', minutes: 30 })
  await card(page, 'Звонок').click()
  const sheet = page.getByRole('dialog', { name: 'Звонок' })

  await expect(sheet.getByRole('button', { name: 'Выполнено', exact: true })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Не выполнена', exact: true })).toBeVisible()
})
