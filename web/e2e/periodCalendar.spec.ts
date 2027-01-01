import { expect, test, type Locator, type Page } from '@playwright/test'
import { openApp, openTab, editTask, openUnscheduledTask, quickAdd } from './helpers'

// The app opens on Monday, 9 November 2026 (see helpers): week 9–15 November, November starts on
// a Sunday and ends on a Monday.

async function openPeriods(page: Page, horizon: 'Неделя' | 'Месяц' | 'Год') {
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: horizon, exact: true }).click()
}

const weekCalendar = (page: Page) => page.getByRole('group', { name: 'Календарь недели' })
const monthCalendar = (page: Page) => page.getByRole('group', { name: 'Календарь месяца' })
const yearCalendar = (page: Page) => page.getByRole('group', { name: 'Календарь года' })
const cell = (calendar: Locator, label: string) => calendar.getByRole('button', { name: new RegExp(`^${label},`) })
const list = (page: Page, title: string) => page.getByRole('region', { name: title })

async function addTask(
  page: Page,
  task: { title: string; horizon?: 'День' | 'Неделя' | 'Месяц' | 'Год'; due: string; slot?: { date: string; start: string } },
) {
  await quickAdd(page, task.title)
  const sheet = await openUnscheduledTask(page, task.title)
  await editTask(page, sheet, {
    horizon: task.horizon,
    due: task.due,
    scheduledDate: task.slot?.date,
    start: task.slot?.start,
    minutes: task.slot ? 60 : undefined,
  })
  await expect(sheet).toBeHidden()
}

test('неделя на «Периодах» показана семью днями с понедельника по воскресенье', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  const days = weekCalendar(page).locator('.week-day')
  const dates = weekCalendar(page).locator('.week-day__date')

  await expect(days).toHaveCount(7)
  await expect(dates.first()).toHaveAccessibleName(/^9 ноября, понедельник,/)
  await expect(dates.first()).toContainText('Пн')
  await expect(dates.last()).toHaveAccessibleName(/^15 ноября, воскресенье,/)
  await expect(dates.last()).toContainText('Вс')
  await expect(days.last()).toHaveClass(/week-day--wide/)
})

test('неделя на стыке лет подписана коротко в одну строку', async ({ page }) => {
  await openApp(page, new Date('2026-12-30T08:00:00+03:00'))
  await openPeriods(page, 'Неделя')
  const label = page.locator('.date-nav__label')

  await expect(label).toContainText('28 декабря – 3 января')
  await expect(label).not.toContainText('2026')
  await expect(label).not.toContainText('2027')
  const whiteSpace = await label.locator('span').last().evaluate((el) => getComputedStyle(el).whiteSpace)
  expect(whiteSpace).toBe('nowrap')
})

test('месяц на «Периодах» показан сеткой его дней, недели в ней начинаются с понедельника', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')
  const calendar = monthCalendar(page)
  const heads = calendar.getByTestId('calendar-head')

  await expect(heads).toHaveText(['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'])
  await expect(calendar.getByRole('button')).toHaveCount(30)
  // 1 November 2026 is a Sunday, so it stands under «Вс»; the 2nd opens the next row under «Пн».
  const first = (await cell(calendar, '1 ноября').boundingBox())!
  const second = (await cell(calendar, '2 ноября').boundingBox())!
  expect(first.x).toBeCloseTo((await heads.nth(6).boundingBox())!.x, 0)
  expect(second.x).toBeCloseTo((await heads.nth(0).boundingBox())!.x, 0)
  expect(second.y).toBeGreaterThan(first.y)
})

test('в сетке месяца дни соседних месяцев не показаны', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')
  const calendar = monthCalendar(page)

  await expect(calendar.getByRole('button', { name: /октября|декабря/ })).toHaveCount(0)
  // Six empty cells before Sunday the 1st and six after Monday the 30th.
  await expect(calendar.getByTestId('calendar-blank')).toHaveCount(12)
  for (const blank of await calendar.getByTestId('calendar-blank').all()) await expect(blank).toHaveText('')
})

test('над календарём месяца подписаны месяц и год', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')

  const label = page.getByText('Ноябрь 2026', { exact: true })
  await expect(label).toBeVisible()
  const labelBox = (await label.boundingBox())!
  expect(labelBox.y + labelBox.height).toBeLessThanOrEqual((await monthCalendar(page).boundingBox())!.y)
})

test('год на «Периодах» показан двенадцатью месяцами', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Год')
  const months = yearCalendar(page).getByRole('button')

  await expect(months).toHaveCount(12)
  await expect(months.first()).toHaveAccessibleName(/^Январь,/)
  await expect(months.last()).toHaveAccessibleName(/^Декабрь,/)
})

test('в клетке дня видно, сколько задач в списке этого дня', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Позвонить', due: '2026-11-11' })
  await addTask(page, { title: 'Купить хлеб', due: '2026-11-11' })
  await addTask(page, { title: 'Отчёт', horizon: 'Неделя', due: '2026-11-13', slot: { date: '2026-11-11', start: '10:00' } })
  await openPeriods(page, 'Неделя')

  const wednesday = cell(weekCalendar(page), '11 ноября')
  await expect(wednesday).toHaveAccessibleName(/3 задачи$/)
  await expect(wednesday.locator('.calendar__count')).toHaveText('3 задачи')
  await expect(cell(weekCalendar(page), '12 ноября').locator('.calendar__count')).toHaveText('')
})

test('в клетке месяца на годе видно, сколько задач в списке этого месяца', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Книга', horizon: 'Месяц', due: '2026-11-20' })
  await addTask(page, { title: 'Счета', horizon: 'Месяц', due: '2026-11-30' })
  await addTask(page, { title: 'Ёлка', horizon: 'Месяц', due: '2026-12-15' })
  await openPeriods(page, 'Год')

  await expect(cell(yearCalendar(page), 'Ноябрь')).toHaveAccessibleName('Ноябрь, 2 задачи')
  await expect(cell(yearCalendar(page), 'Ноябрь').locator('.calendar__count')).toHaveText('2')
  await expect(cell(yearCalendar(page), 'Декабрь')).toHaveAccessibleName('Декабрь, 1 задача')
})

test('сегодняшний день в календаре недели и месяца выделен', async ({ page }) => {
  await openApp(page)

  await openPeriods(page, 'Неделя')
  await expect(weekCalendar(page).locator('[aria-current="date"]')).toHaveCount(1)
  await expect(weekCalendar(page).locator('[aria-current="date"]')).toHaveAccessibleName(/^9 ноября,/)
  await expect(cell(weekCalendar(page), '9 ноября')).toHaveClass(/is-today/)

  await openPeriods(page, 'Месяц')
  await expect(monthCalendar(page).locator('[aria-current="date"]')).toHaveCount(1)
  await expect(monthCalendar(page).locator('[aria-current="date"]')).toHaveAccessibleName(/^9 ноября,/)
})

test('текущий месяц на годе выделен', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Год')

  await expect(yearCalendar(page).locator('[aria-current="date"]')).toHaveCount(1)
  await expect(yearCalendar(page).locator('[aria-current="date"]')).toHaveAccessibleName(/^Ноябрь,/)
  await expect(cell(yearCalendar(page), 'Ноябрь')).toHaveClass(/is-today/)
})

test('общий список периода выводится под календарём', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Отчёт', horizon: 'Неделя', due: '2026-11-13' })
  await openPeriods(page, 'Неделя')

  const general = list(page, 'Задачи недели')
  await expect(general).toContainText('Отчёт')
  const calendarBox = (await weekCalendar(page).boundingBox())!
  expect((await general.boundingBox())!.y).toBeGreaterThanOrEqual(calendarBox.y + calendarBox.height)
})

test('под каждым днём недели видны задачи этого дня', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Отчёт', horizon: 'Неделя', due: '2026-11-13' })
  await addTask(page, { title: 'Позвонить', due: '2026-11-11' })
  await openPeriods(page, 'Неделя')

  const wednesday = weekCalendar(page).locator('.week-day[data-date="2026-11-11"]')
  await expect(wednesday).toContainText('Позвонить')
  await expect(wednesday).not.toContainText('Отчёт')
  await expect(list(page, 'Задачи недели')).toContainText('Отчёт')
})

test('нажатие на день недели открывает этот день', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  await cell(weekCalendar(page), '11 ноября').click()

  await expect(
    page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name: 'День', exact: true }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.date-nav__label')).toContainText('11 ноября')
})

test('на плитке дня недели можно добавить задачу', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  await page.getByRole('button', { name: 'Добавить задачу на 11 ноября' }).click()
  const input = page.getByLabel('Новая задача на 11 ноября')
  await input.fill('Полить цветы')
  await input.press('Enter')

  const wednesday = weekCalendar(page).locator('.week-day[data-date="2026-11-11"]')
  await expect(wednesday).toContainText('Полить цветы')
})

test('с плитки дня недели можно удалить задачу', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Позвонить', due: '2026-11-11' })
  await openPeriods(page, 'Неделя')
  const wednesday = weekCalendar(page).locator('.week-day[data-date="2026-11-11"]')
  await wednesday.getByRole('button', { name: 'Удалить: Позвонить' }).click()
  await page.getByRole('dialog', { name: 'Удалить задачу?' }).getByRole('button', { name: 'Удалить' }).click()
  await expect(wednesday).not.toContainText('Позвонить')
})

test('нажатие на день в месяце показывает внизу список этого дня вместо общего', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Книга', horizon: 'Месяц', due: '2026-11-30' })
  await addTask(page, { title: 'Позвонить', due: '2026-11-20' })
  await openPeriods(page, 'Месяц')

  await cell(monthCalendar(page), '20 ноября').click()

  await expect(list(page, '20 ноября, пятница')).toContainText('Позвонить')
  await expect(list(page, '20 ноября, пятница')).not.toContainText('Книга')
  await expect(list(page, 'Задачи месяца')).toHaveCount(0)
})

test('нажатие на месяц на годе показывает внизу задачи этого месяца с горизонтом «месяц»', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Книга', horizon: 'Месяц', due: '2026-12-20' })
  await addTask(page, { title: 'Позвонить', due: '2026-12-20' })
  await addTask(page, { title: 'Отпуск', horizon: 'Год', due: '2026-12-31' })
  await openPeriods(page, 'Год')

  await cell(yearCalendar(page), 'Декабрь').click()

  const december = list(page, 'Декабрь 2026')
  await expect(december).toContainText('Книга')
  await expect(december).not.toContainText('Позвонить')
  await expect(december).not.toContainText('Отпуск')
})

test('выбранная клетка календаря выделена', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')

  await cell(monthCalendar(page), '11 ноября').click()

  await expect(monthCalendar(page).locator('[aria-pressed="true"]')).toHaveCount(1)
  await expect(cell(monthCalendar(page), '11 ноября')).toHaveAttribute('aria-pressed', 'true')
  await expect(cell(monthCalendar(page), '11 ноября')).toHaveClass(/is-selected/)
})

test('над списком подписано, чей он: всего периода или выбранного дня или месяца', async ({ page }) => {
  await openApp(page)
  const title = (name: string) => page.getByRole('heading', { name, exact: true })

  await openPeriods(page, 'Неделя')
  await expect(title('Задачи недели')).toBeVisible()

  await openPeriods(page, 'Месяц')
  await expect(title('Задачи месяца')).toBeVisible()

  await openPeriods(page, 'Год')
  await expect(title('Задачи года')).toBeVisible()
  await cell(yearCalendar(page), 'Март').click()
  await expect(title('Март 2026')).toBeVisible()
})

test('повторное нажатие на выбранную клетку возвращает общий список', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')
  const wednesday = cell(monthCalendar(page), '11 ноября')

  await wednesday.click()
  await expect(list(page, '11 ноября, среда')).toBeVisible()
  await wednesday.click()

  await expect(list(page, 'Задачи месяца')).toBeVisible()
  await expect(wednesday).toHaveAttribute('aria-pressed', 'false')
})

test('листание периода возвращает общий список', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Месяц')
  await cell(monthCalendar(page), '11 ноября').click()

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(list(page, 'Задачи месяца')).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click()

  await expect(list(page, 'Задачи месяца')).toBeVisible()
  await expect(monthCalendar(page).locator('[aria-pressed="true"]')).toHaveCount(0)
})

test('воскресенье занимает широкую плитку под тремя днями', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  const days = weekCalendar(page).locator('.week-day')
  const monday = (await days.nth(0).boundingBox())!
  const tuesday = (await days.nth(1).boundingBox())!
  const wednesday = (await days.nth(2).boundingBox())!
  const thursday = (await days.nth(3).boundingBox())!
  const sunday = (await days.nth(6).boundingBox())!

  expect(Math.abs(monday.y - tuesday.y)).toBeLessThan(2)
  expect(Math.abs(tuesday.y - wednesday.y)).toBeLessThan(2)
  expect(thursday.y).toBeGreaterThan(monday.y)
  expect(sunday.y).toBeGreaterThan(thursday.y)
  expect(sunday.width).toBeGreaterThan(thursday.width * 2.5)
  const fontSize = await weekCalendar(page)
    .locator('.week-day__date .calendar__count--label')
    .first()
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
  expect(fontSize).toBeLessThanOrEqual(8.5)
})
