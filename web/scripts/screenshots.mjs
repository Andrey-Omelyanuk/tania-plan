// Captures every screen in light and dark theme with sample data, for a quick visual review.
// Run inside Docker after a build: ./scripts/web.sh node scripts/screenshots.mjs <out-dir>
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { chromium, devices } from '@playwright/test'

const out = process.argv[2] ?? 'screenshots'
await mkdir(out, { recursive: true })

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], { stdio: 'ignore' })
await new Promise((resolve) => setTimeout(resolve, 2500))

const day = '2026-11-09'
const at = (h, m) => Date.parse(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+03:00`)
const task = (id, title, start, duration, extra = {}) => ({
  id, title, parentId: null, importance: 'NORMAL', horizon: 'DAY', dueDate: day, scheduledDate: day,
  startMinute: start, durationMinutes: duration, completed: false, notDone: false, rolledOver: false,
  createdAtMillis: 1, ...extra,
})
const sample = {
  tasks: [
    task('a', 'Зарядка', 7 * 60 + 30, 20, { completed: true }),
    task('b', 'Отчёт по проекту', 9 * 60, 120, { importance: 'IMPORTANT' }),
    task('c', 'Созвон с командой', 10 * 60, 45),
    task('d', 'Обед', 13 * 60, 60, { importance: 'UNIMPORTANT' }),
    task('e', 'Английский', 15 * 60, 30, { rolledOver: true }),
    task('f', 'Купить подарок', null, 0, { scheduledDate: null }),
    task('w', 'Подготовить презентацию', null, 0, { horizon: 'WEEK', scheduledDate: null, importance: 'IMPORTANT' }),
    task('w1', 'Собрать данные', null, 0, { horizon: 'WEEK', parentId: 'w', scheduledDate: null, completed: true, createdAtMillis: 2 }),
    task('w2', 'Сделать слайды', null, 0, { horizon: 'WEEK', parentId: 'w', scheduledDate: null, createdAtMillis: 3 }),
  ],
  sessions: [
    { id: 's1', taskId: 'a', startedAtMillis: at(7, 30), endedAtMillis: at(7, 52) },
    { id: 's2', taskId: 'b', startedAtMillis: at(9, 5), endedAtMillis: null },
  ],
  entries: [{ id: 'e1', taskId: 'a', minutes: 22, date: day, source: 'TRACKING' }],
  templates: [{ id: 't', name: 'Утро', items: [{ title: 'Зарядка', importance: 'NORMAL', startMinute: 450, durationMinutes: 20, children: [] }] }],
  settings: { wakeMinute: 420, sleepMinute: 1380, progressMode: 'BY_COMPLETION', themeMode: 'SYSTEM' },
  dayOverrides: [],
}

const browser = await chromium.launch()
for (const scheme of ['light', 'dark']) {
  const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'ru-RU', timezoneId: 'Europe/Moscow', colorScheme: scheme })
  const page = await context.newPage()
  await page.clock.install({ time: new Date(at(9, 40)) })
  await page.goto('http://127.0.0.1:4174/')
  await page.evaluate(async (json) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('tania-plan', 1)
      r.onupgradeneeded = () => r.result.createObjectStore('documents')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    await new Promise((resolve) => {
      const tx = db.transaction('documents', 'readwrite')
      tx.objectStore('documents').put(json, 'planner')
      tx.oncomplete = resolve
    })
  }, JSON.stringify(sample))
  await page.reload()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${scheme}-1-day.png` })

  await page.getByRole('button', { name: /^Отчёт по проекту,/ }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/${scheme}-2-task.png` })
  await page.getByRole('button', { name: 'Закрыть' }).click()

  const tab = (name) => page.getByRole('navigation', { name: 'Разделы' }).getByRole('button', { name }).click()
  await tab('Периоды')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-3-periods.png` })
  await tab('Статистика')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-4-stats.png` })
  await tab('Настройки')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-5-settings.png`, fullPage: false })
  await tab('День')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-6-quick-add.png` })
  const quick = page.getByLabel('Новая задача')
  await quick.fill('Почитать книгу')
  await quick.press('Enter')
  await page.getByRole('region', { name: 'Задачи дня без времени' }).getByRole('button', { name: /^Почитать книгу/ }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-7-task.png` })
  await page.getByRole('button', { name: 'Изменить' }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${scheme}-8-editor.png` })
  await context.close()
}
await browser.close()
server.kill()
