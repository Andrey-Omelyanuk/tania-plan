import { expect, test } from '@playwright/test'
import { addTask, card, openApp, openTab } from './helpers'

test('приложение работает без интернета', async ({ page, context }) => {
  await page.goto('/')
  // The first visit installs the service worker, which caches the whole app.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  await addTask(page, { title: 'Без сети', start: '18:00', minutes: 30 })
  await expect(card(page, 'Без сети')).toBeVisible()
})

test('приложение не обращается ни к каким адресам, кроме своих файлов', async ({ page, baseURL }) => {
  const foreign: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith(baseURL!) && !url.startsWith('data:') && !url.startsWith('blob:')) foreign.push(url)
  })

  await openApp(page)
  await addTask(page, { title: 'Проверка сети', start: '09:00', minutes: 30 })
  for (const tab of ['Обзор', 'Периоды', 'Прогресс', 'День']) {
    await page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name: tab, exact: true }).click()
  }
  await openTab(page, 'Шаблоны')
  await openTab(page, 'Настройки')

  expect(foreign).toEqual([])
})

test('приложение можно установить на главный экран', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()

  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.name).toBe('Планировщик')
  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes)
  expect(sizes).toContain('192x192')
  expect(sizes).toContain('512x512')
  expect(manifest.icons.some((icon: { purpose?: string }) => icon.purpose === 'maskable')).toBe(true)

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
})

test('кнопка «назад» закрывает открытое окно, а не приложение', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Окно', start: '10:00', minutes: 60 })
  await card(page, 'Окно').click()
  const sheet = page.getByRole('dialog', { name: 'Окно' })
  await expect(sheet).toBeVisible()

  await page.goBack()

  await expect(sheet).toBeHidden()
  await expect(card(page, 'Окно')).toBeVisible()
})
