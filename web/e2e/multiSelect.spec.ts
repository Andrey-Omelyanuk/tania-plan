import { expect, test, type Locator, type Page } from '@playwright/test'
import { openApp, openTab, quickAdd } from './helpers'

const unscheduled = (page: Page) => page.getByRole('region', { name: 'Задачи дня без времени' })
const rowButton = (page: Page, title: string) => unscheduled(page).getByRole('button', { name: new RegExp(`^${title}`) })
const selectionBar = (page: Page) => page.getByRole('region', { name: 'Выбранные задачи' })

async function longPress(page: Page, locator: Locator) {
  const box = (await locator.boundingBox())!
  await page.mouse.move(box.x + Math.min(24, box.width / 2), box.y + Math.min(20, box.height / 2))
  await page.mouse.down()
  await page.clock.runFor(500)
  await page.mouse.up()
}

async function selectByLongPress(page: Page, titles: string[]) {
  await longPress(page, rowButton(page, titles[0]!))
  for (const title of titles.slice(1)) await rowButton(page, title).click()
}

test('долгое нажатие на задачу включает выбор нескольких задач', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')

  await longPress(page, rowButton(page, 'Первая'))

  await expect(selectionBar(page)).toContainText('Выбрано: 1')
  await expect(rowButton(page, 'Первая')).toHaveAttribute('aria-pressed', 'true')

  await rowButton(page, 'Вторая').click()

  await expect(selectionBar(page)).toContainText('Выбрано: 2')
  await expect(rowButton(page, 'Вторая')).toHaveAttribute('aria-pressed', 'true')
})

test('в режиме выбора нажатие на задачу отмечает и снимает её', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await longPress(page, rowButton(page, 'Первая'))

  await rowButton(page, 'Вторая').click()
  await expect(selectionBar(page)).toContainText('Выбрано: 2')
  await rowButton(page, 'Вторая').click()
  await expect(selectionBar(page)).toContainText('Выбрано: 1')
  await rowButton(page, 'Первая').click()
  await expect(selectionBar(page)).toHaveCount(0)
})

test('выбранные задачи можно отметить выполненными сразу', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await selectByLongPress(page, ['Первая', 'Вторая'])

  await selectionBar(page).getByRole('button', { name: 'Выполнить', exact: true }).click()

  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await expect(ask).toContainText('«Первая»')
  await ask.getByLabel('Минут').fill('10')
  await ask.getByRole('button', { name: 'Выполнено' }).click()

  await expect(ask).toContainText('«Вторая»')
  await ask.getByLabel('Минут').fill('15')
  await ask.getByRole('button', { name: 'Выполнено' }).click()

  await expect(ask).toBeHidden()
  await expect(unscheduled(page).getByText('выполнена', { exact: true })).toHaveCount(2)
  await expect(selectionBar(page)).toHaveCount(0)
})

test('выбранные задачи можно перенести на завтра', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await selectByLongPress(page, ['Первая', 'Вторая'])

  await selectionBar(page).getByRole('button', { name: 'Перенести', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Перенести задачи' })
  await expect(dialog.getByLabel('Дата')).toHaveValue('2026-11-10')
  await dialog.getByRole('button', { name: 'Перенести', exact: true }).click()

  await expect(page.getByRole('status')).toHaveText('Задачи перенесены: 2')
  await expect(unscheduled(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(unscheduled(page)).toContainText('Первая')
  await expect(unscheduled(page)).toContainText('Вторая')
})

test('выбранные задачи можно перенести на выбранную дату', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await longPress(page, rowButton(page, 'Первая'))

  await selectionBar(page).getByRole('button', { name: 'Перенести', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Перенести задачи' })
  await dialog.getByLabel('Дата').fill('2026-11-12')
  await dialog.getByRole('button', { name: 'Перенести', exact: true }).click()

  await expect(page.getByRole('status')).toHaveText('Задача перенесена')
  await expect(unscheduled(page)).toHaveCount(0)
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(unscheduled(page)).toContainText('Первая')
})

test('объединение выбранных задач создаёт новую основную задачу с пустым названием', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await selectByLongPress(page, ['Первая', 'Вторая'])

  await selectionBar(page).getByRole('button', { name: 'Объединить', exact: true }).click()

  await expect(page.getByRole('status')).toHaveText('Задачи объединены')
  await expect(unscheduled(page).locator('.task-row')).toHaveCount(1)
  await rowButton(page, 'Без названия').click()
  const sheet = page.getByRole('dialog', { name: 'Без названия' })
  await expect(sheet.getByLabel('Название')).toHaveValue('')
})

test('объединённые задачи становятся подзадачами новой основной', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await selectByLongPress(page, ['Первая', 'Вторая'])
  await selectionBar(page).getByRole('button', { name: 'Объединить', exact: true }).click()

  await rowButton(page, 'Без названия').click()
  const subtasks = page.getByRole('dialog', { name: 'Без названия' }).locator('.subtasks')
  await expect(subtasks.getByRole('button', { name: /^Первая/ })).toBeVisible()
  await expect(subtasks.getByRole('button', { name: /^Вторая/ })).toBeVisible()
})

test('после действия выбор задач сбрасывается', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Первая')
  await quickAdd(page, 'Вторая')
  await selectByLongPress(page, ['Первая', 'Вторая'])
  await selectionBar(page).getByRole('button', { name: 'Объединить', exact: true }).click()

  await expect(selectionBar(page)).toHaveCount(0)
  await rowButton(page, 'Без названия').click()
  await expect(page.getByRole('dialog', { name: 'Без названия' })).toBeVisible()
})

test('выбор задач работает и в списках «Периодов»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true }).click()
  await quickAdd(page, 'Отчёт')
  await quickAdd(page, 'План')
  const list = page.getByRole('region', { name: 'Задачи недели' })

  await longPress(page, list.getByRole('button', { name: /^Отчёт/ }))
  await list.getByRole('button', { name: /^План/ }).click()

  await expect(selectionBar(page)).toContainText('Выбрано: 2')
})
