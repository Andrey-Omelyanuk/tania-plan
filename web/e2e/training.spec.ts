import { expect, test } from '@playwright/test'
import { openApp, openMode } from './helpers'

async function openTraining(page: Parameters<typeof openMode>[0]) {
  await openMode(page, 'Тренинг')
}

async function createWorkout(page: Parameters<typeof openMode>[0]) {
  await openTraining(page)
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
}

test('тренировочный блок создаётся кнопкой «Создать тренировку»', async ({ page }) => {
  await openApp(page)
  await openTraining(page)
  await expect(page.getByText('Тренировок пока нет')).toBeVisible()

  await page.getByRole('button', { name: 'Создать тренировку' }).click()

  const block = page.getByRole('region', { name: 'Тренировка 1' })
  await expect(block).toBeVisible()
  await expect(block.getByRole('table')).toBeVisible()
  await expect(block.getByRole('columnheader', { name: 'Упражнение' })).toBeVisible()
  await expect(block.getByRole('columnheader', { name: 'Подходы' })).toBeVisible()
  await expect(block.getByRole('columnheader', { name: 'Ориентир' })).toBeVisible()
  await expect(block.getByRole('columnheader', { name: 'Неделя 1' })).toBeVisible()
})

test('в тренировочном блоке можно выбрать день недели', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const day = page.getByLabel('День недели', { exact: true })

  await day.selectOption({ label: 'Ср' })

  await expect(day).toHaveValue('3')
})

test('число столбцов недели равно наибольшему числу подходов', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = page.getByRole('region', { name: 'Тренировка 1' })

  await block.getByLabel('Подходы упражнения 1', { exact: true }).fill('5')
  await block.getByRole('button', { name: 'Добавить упражнение' }).click()
  await block.getByLabel('Подходы упражнения 2', { exact: true }).fill('2')

  const setHeaders = block.locator('thead tr').nth(1).getByRole('columnheader')
  await expect(setHeaders).toHaveText(['1', '2', '3', '4', '5'])
  await expect(block.getByLabel('Вес, упражнение 2, подход 2', { exact: true })).toBeVisible()
  await expect(block.getByLabel('Вес, упражнение 2, подход 3', { exact: true })).toHaveCount(0)
})

test('у упражнения с меньшим числом подходов лишние столбцы неактивны', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = page.getByRole('region', { name: 'Тренировка 1' })
  await block.getByLabel('Подходы упражнения 1', { exact: true }).fill('4')
  await block.getByRole('button', { name: 'Добавить упражнение' }).click()
  await block.getByLabel('Подходы упражнения 2', { exact: true }).fill('2')

  const rows = block.locator('tbody tr')
  const secondExerciseTop = rows.nth(2)
  const secondExerciseBottom = rows.nth(3)
  await expect(secondExerciseTop.locator('.training__set-cell.is-active')).toHaveCount(2)
  await expect(secondExerciseTop.locator('.training__set-cell.is-unused')).toHaveCount(2)
  await expect(secondExerciseBottom.locator('.training__set-cell.is-active')).toHaveCount(2)
  await expect(secondExerciseBottom.locator('.training__set-cell.is-unused')).toHaveCount(2)
})

test('в тренировочном блоке можно указать упражнение, подходы, ориентир, вес и повторы', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = page.getByRole('region', { name: 'Тренировка 1' })

  await block.getByLabel('Упражнение 1', { exact: true }).fill('Присед')
  await block.getByLabel('Подходы упражнения 1', { exact: true }).fill('2')
  await block.getByLabel('Ориентир упражнения 1', { exact: true }).fill('Спина ровно')
  await block.getByLabel('Вес, упражнение 1, подход 1', { exact: true }).fill('20')
  await block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true }).fill('8')
  await block.getByLabel('Вес, упражнение 1, подход 2', { exact: true }).fill('25')
  await block.getByLabel('Повторы, упражнение 1, подход 2', { exact: true }).fill('6')

  await expect(block.getByLabel('Упражнение 1', { exact: true })).toHaveValue('Присед')
  await expect(block.getByLabel('Ориентир упражнения 1', { exact: true })).toHaveValue('Спина ровно')
  await expect(block.getByLabel('Вес, упражнение 1, подход 2', { exact: true })).toHaveValue('25')
  await expect(block.getByLabel('Повторы, упражнение 1, подход 2', { exact: true })).toHaveValue('6')
})

test('тренировочный блок сохраняется после перезагрузки', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = page.getByRole('region', { name: 'Тренировка 1' })
  await page.getByLabel('День недели', { exact: true }).selectOption({ label: 'Пт' })
  await block.getByLabel('Упражнение 1', { exact: true }).fill('Присед')
  await block.getByLabel('Подходы упражнения 1', { exact: true }).fill('2')
  await block.getByLabel('Ориентир упражнения 1', { exact: true }).fill('Спина ровно')
  await block.getByLabel('Вес, упражнение 1, подход 1', { exact: true }).fill('20')
  await block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true }).fill('8')

  await page.reload()
  await openTraining(page)

  const reloaded = page.getByRole('region', { name: 'Тренировка 1' })
  await expect(page.getByLabel('День недели', { exact: true })).toHaveValue('5')
  await expect(reloaded.getByLabel('Упражнение 1', { exact: true })).toHaveValue('Присед')
  await expect(reloaded.getByLabel('Ориентир упражнения 1', { exact: true })).toHaveValue('Спина ровно')
  await expect(reloaded.getByLabel('Вес, упражнение 1, подход 1', { exact: true })).toHaveValue('20')
  await expect(reloaded.getByLabel('Повторы, упражнение 1, подход 1', { exact: true })).toHaveValue('8')
})

test('можно добавить несколько тренировок и удалить тренировку', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  await page.getByRole('button', { name: 'Добавить тренировку' }).click()

  await expect(page.getByRole('region', { name: 'Тренировка 1' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Тренировка 2' })).toBeVisible()

  await page.getByRole('button', { name: 'Удалить тренировку «Тренировка 2»' }).click()
  await expect(page.getByRole('region', { name: 'Тренировка 2' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Тренировка 1' })).toBeVisible()
})
