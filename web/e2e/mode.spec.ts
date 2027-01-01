import { expect, test } from '@playwright/test'
import { openApp, openTab, swipeTabs } from './helpers'

test('вкладка прогресса внизу называется «Прогресс», а шаблоны и настройки лежат в меню', async ({ page }) => {
  await openApp(page)
  const nav = page.getByRole('navigation', { name: 'Разделы' })

  await expect(nav.getByRole('button', { name: 'Прогресс', exact: true })).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Режим', exact: true })).toHaveCount(0)
  await expect(nav.getByRole('button', { name: 'Шаблоны', exact: true })).toHaveCount(0)
  await expect(nav.getByRole('button', { name: 'Настройки', exact: true })).toHaveCount(0)
  await expect(nav.getByRole('button', { name: 'Периоды', exact: true })).toHaveCount(0)
  await expect(nav.getByRole('button')).toHaveCount(3)

  await page.getByRole('button', { name: 'Меню', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Меню' })
  await expect(menu.getByRole('button', { name: 'Шаблоны', exact: true })).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Настройки', exact: true })).toBeVisible()
})

test('на вкладке «Прогресс» сначала показаны четыре плитки без данных', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  const tiles = page.getByRole('group', { name: 'Разделы прогресса' }).getByRole('button')

  await expect(tiles).toHaveCount(4)
  await expect(page.locator('.progress-tile__title')).toHaveText([
    'Баланс энергии',
    'Тренинг',
    'Семья',
    'Статистика',
  ])
  await expect(page.getByRole('radiogroup', { name: 'Раздел прогресса' })).toHaveCount(0)
  await expect(page.getByRole('table', { name: 'Дневник прогресса' })).toHaveCount(0)
  await expect(page.getByTestId('stats')).toHaveCount(0)
})

test('плитка «Баланс энергии» открывает дневник прогресса, а «Назад» возвращает плитки', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Баланс энергии', exact: true }).click()

  await expect(page.getByRole('table', { name: 'Дневник прогресса' })).toBeVisible()
  await page.getByRole('button', { name: 'К разделам прогресса', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Разделы прогресса' }).getByRole('button')).toHaveCount(4)
})

test('раздел «Тренинг» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Тренинг', exact: true }).click()

  await expect(page.getByText('Тренировок пока нет')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать тренировку' })).toBeVisible()
})

test('раздел «Семья» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Семья', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Семья' })).toBeVisible()
  await expect(page.getByRole('tablist', { name: 'Разделы семьи' })).toBeVisible()
})

test('раздел «Статистика» показывает статистику', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Статистика', exact: true }).click()

  await expect(page.getByTestId('stats')).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio')).toHaveCount(3)
  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio', { name: 'День' })).toHaveCount(0)
})

test('пояснение показателей в статистике спрятано под значок вопроса', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('button', { name: 'Статистика', exact: true }).click()

  await expect(page.getByTestId('stats-explainer')).toBeHidden()
  await page.locator('.stats-help summary').click()
  const explainer = page.getByTestId('stats-explainer')
  await expect(explainer).toBeVisible()
  await expect(explainer).toContainText('Баллы')
  await expect(explainer).toContainText('План')
  await expect(explainer).toContainText('Факт')
  await expect(explainer).toContainText('×2')
  await expect(explainer).toContainText('×0,5')
})

test('свайпом в сторону меняются основные вкладки', async ({ page }) => {
  await openApp(page)
  const nav = page.getByRole('navigation', { name: 'Разделы' })
  const current = (name: string) => nav.getByRole('button', { name, exact: true })

  await expect(current('День')).toHaveAttribute('aria-current', 'page')
  await swipeTabs(page, 'left')
  await expect(current('Обзор')).toHaveAttribute('aria-current', 'page')
  await swipeTabs(page, 'left')
  await expect(current('Прогресс')).toHaveAttribute('aria-current', 'page')
  await swipeTabs(page, 'right')
  await expect(current('Обзор')).toHaveAttribute('aria-current', 'page')
  await swipeTabs(page, 'right')
  await expect(current('День')).toHaveAttribute('aria-current', 'page')
})

test('на вкладке «День» полоса периодов свёрнута и разворачивается по нажатию', async ({ page }) => {
  await openApp(page)
  const horizon = page.getByRole('radiogroup', { name: 'Горизонт' })
  const panel = page.locator('.periods-panel')

  await expect(horizon).toBeVisible()
  await expect(horizon.getByRole('radio')).toHaveText(['День', 'Неделя', 'Месяц', 'Год'])
  await expect(panel).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Календарь недели' })).toHaveCount(0)

  await horizon.getByRole('radio', { name: 'Неделя', exact: true }).click()
  await expect(panel).toBeVisible()
  await expect(page.getByRole('group', { name: 'Календарь недели' })).toBeVisible()
  await expect(page.getByTestId('timeline')).toHaveCount(0)

  await horizon.getByRole('radio', { name: 'Месяц', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Календарь месяца' })).toBeVisible()

  await horizon.getByRole('radio', { name: 'Месяц', exact: true }).click()
  await expect(panel).toHaveCount(0)
  await expect(page.getByTestId('timeline')).toBeVisible()
})

test('нижняя панель компактная и без розовой подсветки активной вкладки', async ({ page }) => {
  await openApp(page)
  const nav = page.getByRole('navigation', { name: 'Разделы' })
  const box = (await nav.boundingBox())!
  expect(box.height).toBeLessThanOrEqual(52)

  const activeIcon = nav.getByRole('button', { name: 'День', exact: true }).locator('.tabbar__icon')
  const background = await activeIcon.evaluate((element) => getComputedStyle(element).backgroundColor)
  expect(background).toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
})
