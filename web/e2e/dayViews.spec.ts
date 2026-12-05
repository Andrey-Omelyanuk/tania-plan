import { expect, test, type Page } from '@playwright/test'
import { addTask, card, openApp } from './helpers'

const VERTICAL = 'Вертикальная лента'
const HORIZONTAL = 'Горизонтальная лента'
const CLOCK = 'Круглые часы'
const VIEWS = [VERTICAL, HORIZONTAL, CLOCK] as const
type View = (typeof VIEWS)[number]

const EVENING = new Date('2026-11-09T18:00:00+03:00')

function viewSwitch(page: Page) {
  return page.getByRole('radiogroup', { name: 'Вид дня' })
}

async function chooseView(page: Page, view: View) {
  await viewSwitch(page).getByRole('radio', { name: view }).click()
}

/** The task's card on a timeline; on the clock, its row in the list under the clock. */
function taskIn(page: Page, view: View, title: string) {
  return view === CLOCK
    ? page.getByTestId('clock-list').getByRole('button', { name: new RegExp(`^${title},`) })
    : card(page, title)
}

function arc(page: Page, title: string) {
  return page.getByTestId('clock').getByRole('button', { name: new RegExp(`^${title},`) })
}

/** Screen point in the middle of a task's arc, and the clock's center on screen. */
async function arcMiddle(page: Page, title: string) {
  return arc(page, title).evaluate((element) => {
    const path = element as SVGPathElement
    const middle = path.getPointAtLength(path.getTotalLength() / 2)
    const point = new DOMPoint(middle.x, middle.y).matrixTransform(path.getScreenCTM()!)
    const box = path.ownerSVGElement!.getBoundingClientRect()
    return { x: point.x, y: point.y, cx: box.left + box.width / 2, cy: box.top + box.height / 2 }
  })
}

async function longPressDrag(page: Page, path: { x: number; y: number }[]) {
  await page.mouse.move(path[0]!.x, path[0]!.y)
  await page.mouse.down()
  await page.clock.runFor(500) // long press arms the drag
  for (const point of path.slice(1)) await page.mouse.move(point.x, point.y)
  await page.mouse.up()
}

test('на экране дня есть переключатель вида: вертикальная лента, горизонтальная лента, круглые часы', async ({ page }) => {
  await openApp(page)
  const options = viewSwitch(page).getByRole('radio')

  await expect(options).toHaveCount(3)
  for (const [index, view] of VIEWS.entries()) await expect(options.nth(index)).toHaveAccessibleName(view)

  await chooseView(page, HORIZONTAL)
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-orientation', 'horizontal')
  await chooseView(page, CLOCK)
  await expect(page.getByTestId('clock')).toBeVisible()
  await chooseView(page, VERTICAL)
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-orientation', 'vertical')
})

test('по умолчанию день показан вертикальной лентой', async ({ page }) => {
  await openApp(page)

  await expect(viewSwitch(page).getByRole('radio', { name: VERTICAL })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-orientation', 'vertical')
})

test('выбранный вид дня остаётся после перезапуска', async ({ page }) => {
  await openApp(page)
  await chooseView(page, CLOCK)

  await page.reload()

  await expect(viewSwitch(page).getByRole('radio', { name: CLOCK })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('clock')).toBeVisible()
})

test('в горизонтальной ленте время идёт слева направо и видно только время бодрствования', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Ранняя', start: '09:00', minutes: 30 })
  await addTask(page, { title: 'Поздняя', start: '11:00', minutes: 30 })
  await chooseView(page, HORIZONTAL)

  const labels = page.getByTestId('timeline').locator('.htimeline__label')
  await expect(labels.first()).toHaveText('07:00')
  await expect(labels.last()).toHaveText('23:00')
  const early = (await card(page, 'Ранняя').boundingBox())!
  const late = (await card(page, 'Поздняя').boundingBox())!
  expect(late.x).toBeGreaterThan(early.x + early.width)
  expect(late.y).toBe(early.y)
})

test('горизонтальная лента листается вбок', async ({ page }) => {
  await openApp(page)
  await chooseView(page, HORIZONTAL)
  const strip = page.getByTestId('timeline')

  const size = await strip.evaluate((el) => ({ scroll: el.scrollWidth, visible: el.clientWidth }))
  await strip.evaluate((el) => el.scrollBy({ left: 500 }))

  expect(size.scroll).toBeGreaterThan(size.visible * 2)
  expect(await strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
})

test('вертикальная и горизонтальная ленты открываются на текущем часе', async ({ page }) => {
  await openApp(page, EVENING)

  await expect(page.getByTestId('now-marker')).toBeInViewport()
  expect(await page.locator('.screen').evaluate((el) => el.scrollTop)).toBeGreaterThan(0)

  await chooseView(page, HORIZONTAL)

  await expect(page.getByTestId('now-marker')).toBeInViewport()
  expect(await page.getByTestId('timeline').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
})

test('в горизонтальной ленте пересекающиеся задачи видны одновременно', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Первая', start: '09:00', minutes: 60 })
  await addTask(page, { title: 'Вторая', start: '09:30', minutes: 60 })
  await chooseView(page, HORIZONTAL)

  await expect(card(page, 'Первая')).toBeVisible()
  await expect(card(page, 'Вторая')).toBeVisible()
  const first = (await card(page, 'Первая').boundingBox())!
  const second = (await card(page, 'Вторая').boundingBox())!
  // Each in its own row: neither card covers the other.
  expect(second.y >= first.y + first.height || first.y >= second.y + second.height).toBe(true)
})

test('перетаскивание задачи вбок в горизонтальной ленте меняет только её время начала', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Первая', start: '07:30', minutes: 60 })
  await addTask(page, { title: 'Вторая', start: '10:00', minutes: 30 })
  await chooseView(page, HORIZONTAL)

  const box = (await card(page, 'Первая').boundingBox())!
  const x = box.x + 20
  const y = box.y + 30
  // 3 px per minute: 180 px to the right is one hour later.
  await longPressDrag(page, [0, 45, 90, 135, 180].map((dx) => ({ x: x + dx, y })))

  await expect(card(page, 'Первая')).toContainText('08:30–09:30')
  await expect(card(page, 'Вторая')).toContainText('10:00–10:30')
})

test('под круглыми часами список задач дня по времени начала', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Вечер', start: '18:00', minutes: 60 })
  await addTask(page, { title: 'Утро', start: '08:30', minutes: 30 })
  await addTask(page, { title: 'Обед', start: '13:00', minutes: 45 })
  await chooseView(page, CLOCK)

  await expect(page.getByTestId('clock-list').locator('.clock-row')).toHaveText([
    /08:30–09:00\s*Утро/,
    /13:00–13:45\s*Обед/,
    /18:00–19:00\s*Вечер/,
  ])
})

test('перетаскивание дуги по кругу меняет только время начала задачи', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Первая', start: '09:00', minutes: 60 })
  await addTask(page, { title: 'Вторая', start: '12:00', minutes: 30 })
  await chooseView(page, CLOCK)

  const { x, y, cx, cy } = await arcMiddle(page, 'Первая')
  const radius = Math.hypot(x - cx, y - cy)
  const from = Math.atan2(x - cx, cy - y)
  // 07:00–23:00 is one turn, so an hour later is 22.5° further clockwise.
  const path = Array.from({ length: 9 }, (_, i) => {
    const angle = from + ((22.5 * i) / 8) * (Math.PI / 180)
    return { x: cx + radius * Math.sin(angle), y: cy - radius * Math.cos(angle) }
  })
  await longPressDrag(page, path)

  await expect(arc(page, 'Первая')).toHaveAccessibleName('Первая, 10:00')
  await expect(taskIn(page, CLOCK, 'Первая')).toContainText('10:00–11:00')
  await expect(taskIn(page, CLOCK, 'Вторая')).toContainText('12:00–12:30')
})

test('сегодня в любом виде дня отмечено текущее время', async ({ page }) => {
  await openApp(page)

  for (const view of VIEWS) {
    await chooseView(page, view)
    await expect(page.getByTestId('now-marker')).toBeVisible()
  }
})

test('нажатие на задачу в любом виде дня открывает её', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Звонок', start: '09:00', minutes: 30 })
  const sheet = page.getByRole('dialog', { name: 'Звонок' })
  const openAndClose = async () => {
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Закрыть' }).click()
    await expect(sheet).toBeHidden()
  }

  await card(page, 'Звонок').click({ position: { x: 15, y: 15 } })
  await openAndClose()
  await chooseView(page, HORIZONTAL)
  await card(page, 'Звонок').click({ position: { x: 15, y: 15 } })
  await openAndClose()
  await chooseView(page, CLOCK)
  const { x, y } = await arcMiddle(page, 'Звонок')
  await page.mouse.click(x, y)
  await openAndClose()
  await taskIn(page, CLOCK, 'Звонок').click({ position: { x: 15, y: 15 } })
  await openAndClose()
})

test('в любом виде дня можно запустить трекинг задачи', async ({ page }) => {
  await openApp(page)
  const titles = { [VERTICAL]: 'Первая', [HORIZONTAL]: 'Вторая', [CLOCK]: 'Третья' }
  for (const [index, title] of Object.values(titles).entries()) {
    await addTask(page, { title, start: `${9 + index}:00`.padStart(5, '0'), minutes: 30 })
  }

  for (const view of VIEWS) {
    await chooseView(page, view)
    const task = taskIn(page, view, titles[view])
    await task.getByRole('button', { name: 'Начать трекинг' }).click()
    await expect(task.getByRole('button', { name: 'Остановить трекинг' })).toBeVisible()
  }
})

test('в любом виде дня можно остановить трекинг', async ({ page }) => {
  await openApp(page)
  const titles = { [VERTICAL]: 'Первая', [HORIZONTAL]: 'Вторая', [CLOCK]: 'Третья' }
  for (const [index, title] of Object.values(titles).entries()) {
    await addTask(page, { title, start: `${9 + index}:00`.padStart(5, '0'), minutes: 30 })
    await card(page, title).getByRole('button', { name: 'Начать трекинг' }).click()
  }
  await page.clock.fastForward('10:00')

  for (const view of VIEWS) {
    await chooseView(page, view)
    const task = taskIn(page, view, titles[view])
    await task.getByRole('button', { name: 'Остановить трекинг' }).click()
    await expect(task.getByRole('button', { name: 'Начать трекинг' })).toBeVisible()
  }
})

test('задачи дня без времени видны в любом виде дня', async ({ page }) => {
  await openApp(page)
  await page.getByRole('button', { name: 'Добавить задачу' }).click()
  const form = page.getByRole('dialog', { name: /Новая/ })
  await form.getByLabel('Название').fill('Купить подарок')
  await form.getByRole('switch').uncheck()
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toBeHidden()

  for (const view of VIEWS) {
    await chooseView(page, view)
    await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toContainText('Купить подарок')
  }
})
