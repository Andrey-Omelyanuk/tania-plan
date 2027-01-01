import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { addTask, card, openApp, openMode, openTab, openUnscheduledTask, quickAdd, waitForSaved } from './helpers'

test('быстро добавленная задача остаётся после перезагрузки страницы', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Зарядка', start: '09:00', minutes: 20, importance: 'Важная' })
  await expect(card(page, 'Зарядка')).toContainText('09:00–09:20')

  await page.reload()

  await expect(card(page, 'Зарядка')).toContainText('09:00–09:20')
})

test('перетаскивание карточки в сетке меняет время начала только у неё', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Первая', start: '09:00', minutes: 60 })
  await addTask(page, { title: 'Вторая', start: '11:00', minutes: 30 })

  await card(page, 'Первая').scrollIntoViewIfNeeded()
  const box = (await card(page, 'Первая').boundingBox())!
  const x = box.x + 20
  const y = box.y + 12
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.clock.runFor(500) // long press arms the drag
  // 1.2 px per minute: 72 px down is one hour later.
  await page.mouse.move(x, y + 36, { steps: 4 })
  await page.mouse.move(x, y + 72, { steps: 4 })
  await page.mouse.up()

  await expect(card(page, 'Первая')).toContainText('10:00–11:00')
  await expect(card(page, 'Вторая')).toContainText('11:00–11:30')
})

test('трекинг из карточки начисляет баллы, которые видны в статистике', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Отчёт', start: '08:00', minutes: 60, importance: 'Важная' })

  await card(page, 'Отчёт').getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward('25:00')
  await expect(card(page, 'Отчёт')).toContainText('25м')

  await page.reload() // tracking survives closing the app
  await expect(card(page, 'Отчёт')).toContainText('25м')
  await card(page, 'Отчёт').getByRole('button', { name: 'Остановить трекинг' }).click()

  await openMode(page, 'Статистика')
  // 25 minutes × importance 2.
  await expect(page.getByTestId('stats')).toContainText('Баллы50')
  await expect(page.getByTestId('stats')).toContainText('Факт25м')
})

test('трекинг продолжается после закрытия приложения и открытия его заново', async ({ page }) => {
  const context = page.context()
  await openApp(page)
  await addTask(page, { title: 'Фоновый отчёт', start: '08:00', minutes: 60 })
  await card(page, 'Фоновый отчёт').getByRole('button', { name: 'Начать трекинг' }).click()
  await waitForSaved(page, '"endedAtMillis": null')
  await page.close()

  const reopened = await context.newPage()
  await openApp(reopened, new Date('2026-11-09T08:20:00+03:00'))

  await expect(card(reopened, 'Фоновый отчёт')).toContainText(/(19|20)м/)
  await expect(card(reopened, 'Фоновый отчёт').getByRole('button', { name: 'Остановить трекинг' })).toBeVisible()
})

test('выполнение задачи со временем и датой не спрашивает время и начисляет баллы за план', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '12:00', minutes: 30 })
  await card(page, 'Звонок').click()
  await page.getByRole('button', { name: 'Выполнено' }).click()

  await expect(page.getByRole('dialog', { name: 'Сколько времени заняло?' })).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Задача выполнена')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openMode(page, 'Статистика')
  await expect(page.getByTestId('stats')).toContainText('Баллы30')
  await expect(page.getByTestId('stats')).toContainText('Факт30м')
})

test('окно времени после «Выполнено» не вызывает клавиатуру', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Звонок')
  await page
    .getByRole('region', { name: 'Задачи дня без времени' })
    .getByRole('button', { name: 'Выполнить: Звонок' })
    .click()

  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await expect(ask).toBeVisible()
  await expect(ask.getByLabel('Минут')).not.toBeFocused()

  await ask.getByRole('button', { name: '15', exact: true }).click()
  await ask.getByRole('button', { name: 'Выполнено' }).click()
  await expect(page.getByRole('status')).toHaveText('Задача выполнена')
})

test('у задачи с подзадачами есть кнопка «Выполнено» и она выполняет все подзадачи', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Утро', start: '07:00', minutes: 60 })
  await card(page, 'Утро').click()
  const sheet = page.getByRole('dialog', { name: 'Утро' })
  await sheet.getByRole('button', { name: 'Подзадача' }).click()
  const input = sheet.getByLabel('Новая подзадача')
  await input.fill('Душ')
  await input.press('Enter')
  await expect(sheet.getByRole('button', { name: 'Выполнено', exact: true })).toBeVisible()

  await sheet.getByRole('button', { name: 'Выполнено', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Сколько времени заняло?' })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await card(page, 'Утро').click()
  const reopened = page.getByRole('dialog', { name: 'Утро' })
  await expect(reopened.getByText('выполнена', { exact: true })).toBeVisible()
  await expect(
    reopened.locator('.subtasks').getByRole('button', { name: 'Снять отметку: Душ' }),
  ).toHaveAttribute('aria-pressed', 'true')
})

test('нажатие на кружок подзадачи отмечает её выполненной без открытия карточки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Утро')
  let sheet = await openUnscheduledTask(page, 'Утро')
  await sheet.getByRole('button', { name: 'Подзадача' }).click()
  const input = sheet.getByLabel('Новая подзадача')
  await input.fill('Душ')
  await input.press('Enter')

  await sheet.getByRole('button', { name: 'Выполнить: Душ' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(sheet.getByRole('button', { name: 'Снять отметку: Душ' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByText('Душ', { exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await expect(sheet).toBeVisible()

  await sheet.getByRole('button', { name: 'Снять отметку: Душ' }).click()
  await expect(sheet.getByRole('button', { name: 'Выполнить: Душ' })).toHaveAttribute('aria-pressed', 'false')
  sheet = page.getByRole('dialog', { name: 'Утро' })
  await expect(sheet).toBeVisible()
})

test('подзадачи, шаблон и применение шаблона на другой день', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Утро', start: '07:00', minutes: 60 })
  await card(page, 'Утро').click()
  const sheet = page.getByRole('dialog', { name: 'Утро' })
  await sheet.getByRole('button', { name: 'Подзадача' }).click()
  const subtaskInput = sheet.getByLabel('Новая подзадача')
  await subtaskInput.fill('Душ')
  await subtaskInput.press('Enter')

  await expect(sheet.locator('.subtasks')).toContainText('Душ')
  await sheet.getByRole('button', { name: 'В шаблон' }).click()
  await page.getByRole('dialog', { name: 'Сохранить как шаблон' }).getByRole('button', { name: 'Сохранить' }).click()
  await sheet.getByRole('button', { name: 'Закрыть' }).click()

  await openTab(page, 'Шаблоны')
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await page.getByRole('button', { name: 'Применить' }).click()
  await openTab(page, 'День')

  await expect(card(page, 'Утро')).toBeVisible()
  await expect(page.locator('.date-nav__hint')).toHaveText('Завтра')
})

test('выбранная тема применяется и остаётся после перезагрузки', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Настройки')
  await page.getByRole('radio', { name: 'Тёмная' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.reload()

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('данные сохраняются в файл и загружаются из него на чистом устройстве', async ({ page, browser }) => {
  await openApp(page)
  await addTask(page, { title: 'Переезд', start: '15:00', minutes: 45 })
  await openTab(page, 'Настройки')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Сохранить в файл' }).click()
  const file = await (await downloading).path()
  const text = await readFile(file, 'utf8')
  expect(JSON.parse(text).tasks[0].title).toBe('Переезд')

  const fresh = await (await browser.newContext({ locale: 'ru-RU', timezoneId: 'Europe/Moscow' })).newPage()
  await openApp(fresh)
  await openTab(fresh, 'Настройки')
  await fresh.getByTestId('import-file').setInputFiles({ name: 'planner.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await fresh.getByRole('dialog', { name: 'Заменить данные?' }).getByRole('button', { name: 'Заменить' }).click()
  await expect(fresh.getByRole('status')).toHaveText('Данные загружены')
  await openTab(fresh, 'День')

  await expect(card(fresh, 'Переезд')).toContainText('15:00–15:45')
})

test('после выполнения карточка задачи закрывается', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '12:00', minutes: 30 })
  await card(page, 'Звонок').getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward('10:00')
  await card(page, 'Звонок').click()
  const sheet = page.getByRole('dialog', { name: 'Звонок' })
  await sheet.getByRole('button', { name: 'Выполнено', exact: true }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'Звонок')).toHaveClass(/is-completed/)
})

test('время трекинга суммируется после остановки и повторного запуска', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Отчёт', start: '08:00', minutes: 60 })
  const taskCard = card(page, 'Отчёт')

  await taskCard.getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward('10:00')
  await expect(taskCard).toContainText('10м')
  await taskCard.getByRole('button', { name: 'Остановить трекинг' }).click()
  await expect(taskCard).toContainText('10м')

  await taskCard.getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward('05:00')
  await expect(taskCard).toContainText('15м')
  await taskCard.getByRole('button', { name: 'Остановить трекинг' }).click()
  await expect(taskCard).toContainText('15м')

  await taskCard.click()
  const sheet = page.getByRole('dialog', { name: 'Отчёт' })
  await sheet.locator('summary').click()
  await expect(sheet.getByTestId('actual')).toHaveText('15м')
})
