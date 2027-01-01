import { expect, test, type Page } from '@playwright/test'
import { addTask, card, openApp, openPeriods, openUnscheduledTask, quickAdd } from './helpers'

const unscheduled = (page: Page) => page.getByRole('region', { name: 'Задачи дня без времени' })

test('срок, план и факт скрыты в карточке под «Подробнее»', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await expect(sheet.getByLabel('Название')).toBeVisible()
  await expect(sheet.getByTestId('planned')).toBeHidden()
  await expect(sheet.getByTestId('actual')).toBeHidden()
  await expect(sheet.locator('.detail__facts').getByText('Срок', { exact: true })).toBeHidden()
  await expect(sheet.locator('.detail__facts').getByText('В плане', { exact: true })).toBeHidden()
})

test('нажатие на «Подробнее» показывает срок, план, факт и процент', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await sheet.locator('summary').click()

  await expect(sheet.locator('.detail__facts').getByText('Срок', { exact: true })).toBeVisible()
  await expect(sheet).toContainText('9 ноября 2026')
  await expect(sheet.getByTestId('planned')).toBeVisible()
  await expect(sheet.getByTestId('actual')).toBeVisible()
  await expect(sheet.getByRole('progressbar', { name: 'Выполнение' })).toBeVisible()
})

test('нажатие на задачу сразу показывает кнопки действий', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  for (const name of ['Начать трекинг', 'Подзадача', 'В шаблон', 'Удалить', 'Сохранить']) {
    await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(sheet.getByRole('button', { name: 'Изменить' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Выполнено' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Не выполнена' })).toHaveCount(0)
})

test('у задачи в списке есть кнопки «Выполнить», «Не выполнена» и «Удалить» без открытия карточки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')

  await expect(unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' })).toBeVisible()
  await expect(unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' })).toBeVisible()
  await expect(unscheduled(page).getByRole('button', { name: 'Удалить: Позвонить' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('«Выполнить» в списке отмечает задачу выполненной', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' }).click()

  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await expect(ask).toBeVisible()
  await ask.getByLabel('Минут').fill('15')
  await ask.getByRole('button', { name: 'Выполнено' }).click()

  await expect(page.getByRole('status')).toHaveText('Задача выполнена')
  await expect(unscheduled(page)).toContainText('выполнена')
  await expect(unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' })).toHaveCount(0)
})

test('«Не выполнена» в списке отмечает задачу невыполненной', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' }).click()

  await expect(page.getByRole('status')).toHaveText('Отмечено как не выполнена')
  await expect(unscheduled(page)).toContainText('не выполнена')
  await expect(unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' })).toHaveCount(0)
})

test('«Удалить» в списке спрашивает подтверждение и удаляет задачу', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Удалить: Позвонить' }).click()

  const confirm = page.getByRole('dialog', { name: 'Удалить задачу?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Удалить' }).click()

  await expect(confirm).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Задача удалена')
  await expect(unscheduled(page)).toHaveCount(0)
})

test('быстрые действия есть и в списках «Периодов»', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  await quickAdd(page, 'Отчёт')

  const list = page.getByRole('region', { name: 'Задачи недели' })
  await expect(list.getByRole('button', { name: 'Выполнить: Отчёт' })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Не выполнена: Отчёт' })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Удалить: Отчёт' })).toBeVisible()
})

test('выполнение задачи из списка можно отменить и вернуть её в работу', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' }).click()
  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await ask.getByLabel('Минут').fill('15')
  await ask.getByRole('button', { name: 'Выполнено' }).click()
  await expect(unscheduled(page)).toContainText('выполнена')

  await unscheduled(page).getByRole('button', { name: 'Вернуть в работу: Позвонить' }).click()

  await expect(page.getByRole('status')).toHaveText('Выполнение отменено')
  await expect(unscheduled(page)).not.toContainText('выполнена')
  await expect(unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' })).toBeVisible()
  await expect(unscheduled(page)).toContainText('0%')
})

test('выполнение задачи со временем можно отменить из карточки', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '12:00', minutes: 30 })
  await card(page, 'Звонок').click()
  await page.getByRole('button', { name: 'Выполнено', exact: true }).click()
  await expect(card(page, 'Звонок')).toHaveClass(/is-completed/)

  await card(page, 'Звонок').click()
  const sheet = page.getByRole('dialog', { name: 'Звонок' })
  await sheet.getByRole('button', { name: 'Вернуть в работу' }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'Звонок')).not.toHaveClass(/is-completed/)
})

test('название задачи всегда занимает всю ширину карточки, а плашки идут в столбик', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Очень длинное название задачи для проверки переноса и ширины')
  await quickAdd(page, 'Короткая')
  await unscheduled(page).getByRole('button', { name: 'Выполнить: Короткая' }).click()
  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await ask.getByLabel('Минут').fill('15')
  await ask.getByRole('button', { name: 'Выполнено' }).click()

  const rows = unscheduled(page).locator('.task-row')
  const longRow = rows.filter({ hasText: 'Очень длинное название' })
  const shortRow = rows.filter({ hasText: 'Короткая' })
  const titleWidth = (row: ReturnType<typeof rows.filter>) =>
    row.locator('.task-row__title').evaluate((element) => element.getBoundingClientRect().width)
  const longWidth = await titleWidth(longRow)
  const shortWidth = await titleWidth(shortRow)
  const rowWidth = await shortRow.evaluate((element) => element.getBoundingClientRect().width)

  expect(Math.abs(longWidth - shortWidth)).toBeLessThanOrEqual(1)
  expect(longWidth).toBeGreaterThan(rowWidth - 40)

  for (const row of [longRow, shortRow]) {
    const chips = row.locator('.task-row__chips .task-chip')
    await expect(chips).toHaveCount(2)
    const first = (await chips.nth(0).boundingBox())!
    const second = (await chips.nth(1).boundingBox())!
    expect(second.y).toBeGreaterThan(first.y + first.height - 1)
    expect(Math.abs(second.x - first.x)).toBeLessThan(2)
  }
})
