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

test('внутри «Прогресса» есть разделы «Дневник прогресса», «Тренинг», «Семья» и «Статистика»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  const radios = page.getByRole('radiogroup', { name: 'Раздел прогресса' }).getByRole('radio')

  await expect(radios).toHaveCount(4)
  await expect(radios).toHaveText(['Дневник прогресса', 'Тренинг', 'Семья', 'Статистика'])
})

test('по умолчанию открыт «Дневник прогресса»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')

  await expect(page.getByRole('radio', { name: 'Дневник прогресса', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('table', { name: 'Дневник прогресса' })).toBeVisible()
})

test('раздел «Тренинг» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('radio', { name: 'Тренинг', exact: true }).click()

  await expect(page.getByText('Тренировок пока нет')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать тренировку' })).toBeVisible()
})

test('раздел «Семья» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('radio', { name: 'Семья', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Семья' })).toBeVisible()
  await expect(page.getByRole('tablist', { name: 'Разделы семьи' })).toBeVisible()
})

test('раздел «Статистика» показывает статистику', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('radio', { name: 'Статистика', exact: true }).click()

  await expect(page.getByTestId('stats')).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio')).toHaveCount(3)
  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio', { name: 'День' })).toHaveCount(0)
})

test('пояснение показателей в статистике спрятано под значок вопроса', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Прогресс')
  await page.getByRole('radio', { name: 'Статистика', exact: true }).click()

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
