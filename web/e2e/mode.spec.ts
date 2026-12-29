import { expect, test } from '@playwright/test'
import { openApp, openTab } from './helpers'

test('вкладка «Статистика» внизу называется «Режим»', async ({ page }) => {
  await openApp(page)
  const nav = page.getByRole('navigation', { name: 'Разделы' })

  await expect(nav.getByRole('button', { name: 'Режим', exact: true })).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Статистика', exact: true })).toHaveCount(0)
})

test('внутри «Режима» есть разделы «Дневник прогресса», «Тренинг», «Семейное» и «Статистика»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')
  const radios = page.getByRole('radiogroup', { name: 'Раздел режима' }).getByRole('radio')

  await expect(radios).toHaveCount(4)
  await expect(radios).toHaveText(['Дневник прогресса', 'Тренинг', 'Семейное', 'Статистика'])
})

test('по умолчанию открыт «Дневник прогресса»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')

  await expect(page.getByRole('radio', { name: 'Дневник прогресса', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('table', { name: 'Дневник прогресса' })).toBeVisible()
})

test('раздел «Тренинг» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')
  await page.getByRole('radio', { name: 'Тренинг', exact: true }).click()

  await expect(page.getByText('Тренировок пока нет')).toBeVisible()
})

test('раздел «Семейное» открывается', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')
  await page.getByRole('radio', { name: 'Семейное', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Семья' })).toBeVisible()
  await expect(page.getByRole('tablist', { name: 'Разделы семьи' })).toBeVisible()
})

test('раздел «Статистика» показывает статистику', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')
  await page.getByRole('radio', { name: 'Статистика', exact: true }).click()

  await expect(page.getByTestId('stats')).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Период' })).toBeVisible()
})

test('внизу статистики есть пояснение баллов, плана и факта', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Режим')
  await page.getByRole('radio', { name: 'Статистика', exact: true }).click()

  const explainer = page.getByTestId('stats-explainer')
  await expect(explainer).toBeVisible()
  await expect(explainer).toContainText('Баллы')
  await expect(explainer).toContainText('План')
  await expect(explainer).toContainText('Факт')
  await expect(explainer).toContainText('×2')
  await expect(explainer).toContainText('×0,5')
})
