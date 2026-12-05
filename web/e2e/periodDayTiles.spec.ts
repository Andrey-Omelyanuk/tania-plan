import { expect, test, type Page } from '@playwright/test'
import { addTask, card, openApp, openTab } from './helpers'

async function openDayTiles(page: Page) {
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'День', exact: true }).click()
}

const tiles = (page: Page) => page.getByRole('region', { name: 'Задачи дня' })
const tile = (page: Page, title: string) => tiles(page).getByRole('button', { name: new RegExp(`^${title}`) })

async function addUnscheduled(page: Page, title: string) {
  await page.getByRole('button', { name: 'Добавить задачу' }).click()
  const form = page.getByRole('dialog', { name: /Новая/ })
  await form.getByLabel('Название').fill(title)
  await form.getByRole('switch').uncheck()
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toBeHidden()
}

/** The computed color a CSS custom property stands for, in the form getComputedStyle reports colors. */
function cssColor(page: Page, variable: string) {
  return page.evaluate((name) => {
    const probe = document.createElement('div')
    probe.style.color = `var(${name})`
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, variable)
}

test('на «Периоды → День» задачи дня показаны плитками, а не списком', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Зарядка', start: '09:00', minutes: 20 })
  await addUnscheduled(page, 'Купить хлеб')
  await openDayTiles(page)

  await expect(tiles(page).locator('.tile')).toHaveCount(2)
  await expect(page.locator('.task-row')).toHaveCount(0)
})

test('плитки идут сеткой по три в ряд', async ({ page }) => {
  await openApp(page)
  for (const [index, title] of ['Первая', 'Вторая', 'Третья', 'Четвёртая'].entries()) {
    await addTask(page, { title, start: `${10 + index}:00`, minutes: 30 })
  }
  await openDayTiles(page)

  const boxes = await Promise.all((await tiles(page).locator('.tile').all()).map(async (t) => (await t.boundingBox())!))
  expect(boxes).toHaveLength(4)
  expect(boxes[1]!.y).toBe(boxes[0]!.y)
  expect(boxes[2]!.y).toBe(boxes[0]!.y)
  expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x)
  expect(boxes[2]!.x).toBeGreaterThan(boxes[1]!.x)
  expect(boxes[3]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 1)
  expect(boxes[3]!.x).toBe(boxes[0]!.x)
})

test('на плитке видны значок и название задачи', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Позвонить маме', start: '12:00', minutes: 15 })
  await openDayTiles(page)

  const call = tile(page, 'Позвонить маме')
  await expect(call.locator('.tile__icon')).toBeVisible()
  await expect(call.locator('.tile__icon')).toHaveText('П')
  await expect(call.locator('.tile__title')).toHaveText('Позвонить маме')
})

test('цвет значка показывает важность задачи', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Важная', start: '09:00', minutes: 30, importance: 'Важная' })
  await addTask(page, { title: 'Обычная', start: '10:00', minutes: 30, importance: 'Обычная' })
  await addTask(page, { title: 'Неважная', start: '11:00', minutes: 30, importance: 'Неважная' })
  await openDayTiles(page)
  const iconColor = (title: string) =>
    tile(page, title).locator('.tile__icon').evaluate((el) => getComputedStyle(el).backgroundColor)

  expect(await iconColor('Важная')).toBe(await cssColor(page, '--important'))
  expect(await iconColor('Обычная')).toBe(await cssColor(page, '--normal'))
  expect(await iconColor('Неважная')).toBe(await cssColor(page, '--unimportant'))
})

test('кольцо вокруг значка показывает процент выполнения', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '09:00', minutes: 30 })
  await addTask(page, { title: 'Отчёт', start: '10:00', minutes: 60 })
  await card(page, 'Звонок').click()
  await page.getByRole('button', { name: 'Выполнено' }).click()
  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await ask.getByLabel('Минут').fill('20')
  await ask.getByRole('button', { name: 'Выполнено' }).click()
  await page.getByRole('dialog', { name: 'Звонок' }).getByRole('button', { name: 'Закрыть' }).click()
  await openDayTiles(page)

  const ring = (title: string) => tile(page, title).locator('.tile__ring')
  await expect(ring('Звонок')).toHaveAttribute('data-percent', '100')
  await expect(ring('Отчёт')).toHaveAttribute('data-percent', '0')
  // A full ring has no gap left; an empty one is all gap.
  const offset = (title: string) =>
    ring(title).locator('.tile__ring-fill').evaluate((el) => Number(el.getAttribute('stroke-dashoffset')))
  expect(await offset('Звонок')).toBe(0)
  expect(await offset('Отчёт')).toBeGreaterThan(100)
})

test('у задачи, поставленной на время, на плитке видно время начала', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Зарядка', start: '09:15', minutes: 20 })
  await addUnscheduled(page, 'Купить хлеб')
  await openDayTiles(page)

  await expect(tile(page, 'Зарядка').locator('.tile__time')).toHaveText('09:15')
  await expect(tile(page, 'Купить хлеб').locator('.tile__time')).toHaveCount(0)
})

test('перенесённая задача отмечена на плитке', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Добавить задачу' }).click()
  const form = page.getByRole('dialog', { name: /Новая/ })
  await form.getByLabel('Название').fill('Разобрать документы')
  await form.getByLabel('Срок').fill('2026-11-08')
  await form.getByLabel('Дата в сетке').fill('2026-11-08')
  await form.getByLabel('Начало').fill('10:00')
  await form.getByLabel('Минут').fill('45')
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await addTask(page, { title: 'Зарядка', start: '09:00', minutes: 20 })

  await page.reload() // yesterday's unfinished task rolls over on start
  await openDayTiles(page)

  await expect(tile(page, 'Разобрать документы').getByTestId('tile-rolled')).toBeVisible()
  await expect(tile(page, 'Зарядка').getByTestId('tile-rolled')).toHaveCount(0)
})

test('нажатие на плитку открывает задачу', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '09:00', minutes: 30 })
  await openDayTiles(page)

  await tile(page, 'Звонок').click()

  await expect(page.getByRole('dialog', { name: 'Звонок' })).toBeVisible()
})
