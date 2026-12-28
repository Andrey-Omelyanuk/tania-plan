import { expect, test, type Locator, type Page } from '@playwright/test'
import { openApp, openMode } from './helpers'

async function openTraining(page: Page) {
  await openMode(page, 'Тренинг')
}

async function createWorkout(page: Page) {
  await openTraining(page)
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
}

async function openWorkout(page: Page, title = 'Тренировка 1'): Promise<Locator> {
  await page.locator('.training-card').filter({ hasText: title }).click()
  const dialog = page.getByRole('dialog', { name: title })
  await expect(dialog).toBeVisible()
  return dialog
}

async function longPressExercise(page: Page, dialog: Locator, number: number) {
  const button = dialog.getByRole('button', { name: new RegExp(`^Упражнение ${number}:`) })
  const box = (await button.boundingBox())!
  await page.mouse.move(box.x + Math.min(24, box.width / 2), box.y + box.height / 2)
  await page.mouse.down()
  await page.clock.runFor(500)
  await page.mouse.up()
}

async function renameExercise(page: Page, dialog: Locator, number: number, name: string) {
  await longPressExercise(page, dialog, number)
  await page.getByRole('button', { name: 'Изменить текст' }).click()
  const rename = page.getByRole('dialog', { name: 'Изменить текст' })
  await rename.getByLabel('Название упражнения').fill(name)
  await rename.getByRole('button', { name: 'Сохранить' }).click()
  await expect(rename).toBeHidden()
}

test('тренировочный блок создаётся кнопкой «Создать тренировку»', async ({ page }) => {
  await openApp(page)
  await openTraining(page)
  await expect(page.getByText('Тренировок пока нет')).toBeVisible()

  await page.getByRole('button', { name: 'Создать тренировку' }).click()

  await expect(page.locator('.training-card')).toContainText('Тренировка 1')
})

test('тренировка свёрнута в списке и раскрывается на весь экран по нажатию', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  await expect(page.getByRole('table')).toHaveCount(0)

  const dialog = await openWorkout(page)

  await expect(dialog).toHaveClass(/sheet--full/)
  await expect(dialog.getByRole('table')).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Упражнение' })).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Подходы' })).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Ориентир' })).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Неделя 1' })).toBeVisible()
})

test('в тренировочном блоке можно выбрать день недели', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const dialog = await openWorkout(page)

  await dialog.getByLabel('День недели', { exact: true }).selectOption({ label: 'Ср' })

  await expect(dialog.getByLabel('День недели', { exact: true })).toHaveValue('3')
})

test('число столбцов недели равно наибольшему числу подходов', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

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
  const block = await openWorkout(page)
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

test('у упражнения нет крестика удаления', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

  await expect(block.getByRole('button', { name: /Удалить упражнение/ })).toHaveCount(0)
})

test('долгое нажатие на упражнение открывает выбор «Изменить текст» и «Удалить»', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

  await longPressExercise(page, block, 1)

  await expect(page.getByRole('button', { name: 'Изменить текст' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Удалить', exact: true })).toBeVisible()
})

test('«Изменить текст» меняет название упражнения', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

  await renameExercise(page, block, 1, 'Присед')

  await expect(block.getByRole('button', { name: 'Упражнение 1: Присед' })).toBeVisible()
})

test('«Удалить» удаляет упражнение', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)
  await block.getByRole('button', { name: 'Добавить упражнение' }).click()

  await longPressExercise(page, block, 2)
  await page.getByRole('button', { name: 'Удалить', exact: true }).click()

  await expect(block.getByRole('button', { name: /^Упражнение 2:/ })).toHaveCount(0)
  await expect(block.getByRole('button', { name: /^Упражнение 1:/ })).toBeVisible()
})

test('в тренировочном блоке можно указать упражнение, подходы, ориентир, вес и повторы', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)
  await renameExercise(page, block, 1, 'Присед')

  await block.getByLabel('Ориентир упражнения 1', { exact: true }).fill('Спина ровно')
  await block.getByLabel('Вес, упражнение 1, подход 1', { exact: true }).fill('20')
  await block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true }).fill('8')
  await block.getByLabel('Вес, упражнение 1, подход 2', { exact: true }).fill('25')
  await block.getByLabel('Повторы, упражнение 1, подход 2', { exact: true }).fill('6')

  await expect(block.getByRole('button', { name: 'Упражнение 1: Присед' })).toBeVisible()
  await expect(block.getByLabel('Ориентир упражнения 1', { exact: true })).toHaveValue('Спина ровно')
  await expect(block.getByLabel('Вес, упражнение 1, подход 2', { exact: true })).toHaveValue('25')
  await expect(block.getByLabel('Повторы, упражнение 1, подход 2', { exact: true })).toHaveValue('6')
})

test('тренировочный блок сохраняется после перезагрузки', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  let block = await openWorkout(page)
  await block.getByLabel('День недели', { exact: true }).selectOption({ label: 'Пт' })
  await renameExercise(page, block, 1, 'Присед')
  await block.getByLabel('Подходы упражнения 1', { exact: true }).fill('2')
  await block.getByLabel('Ориентир упражнения 1', { exact: true }).fill('Спина ровно')
  await block.getByLabel('Вес, упражнение 1, подход 1', { exact: true }).fill('20')
  await block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true }).fill('8')

  await page.reload()
  await openTraining(page)
  await expect(page.locator('.training-card')).toContainText('Пт')
  block = await openWorkout(page)

  await expect(block.getByLabel('День недели', { exact: true })).toHaveValue('5')
  await expect(block.getByRole('button', { name: 'Упражнение 1: Присед' })).toBeVisible()
  await expect(block.getByLabel('Ориентир упражнения 1', { exact: true })).toHaveValue('Спина ровно')
  await expect(block.getByLabel('Вес, упражнение 1, подход 1', { exact: true })).toHaveValue('20')
  await expect(block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true })).toHaveValue('8')
})

test('когда неделя заполнена, появляется следующая неделя', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

  for (let set = 1; set <= 3; set += 1) {
    await block.getByLabel(`Вес, упражнение 1, подход ${set}`, { exact: true }).fill(String(20 + set))
    await block.getByLabel(`Повторы, упражнение 1, подход ${set}`, { exact: true }).fill('8')
  }

  await expect(block.getByRole('tab', { name: 'Неделя 2' })).toBeVisible()
  await expect(block.getByRole('tab', { name: 'Неделя 2' })).toHaveAttribute('aria-selected', 'true')
  await expect(block.getByRole('columnheader', { name: 'Неделя 2' })).toBeVisible()
})

test('в последующей неделе можно скопировать вес с прошлой недели', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  const block = await openWorkout(page)

  for (let set = 1; set <= 3; set += 1) {
    await block.getByLabel(`Вес, упражнение 1, подход ${set}`, { exact: true }).fill(String(20 + set * 5))
    await block.getByLabel(`Повторы, упражнение 1, подход ${set}`, { exact: true }).fill('8')
  }
  await expect(block.getByRole('tab', { name: 'Неделя 2' })).toHaveAttribute('aria-selected', 'true')

  await block.getByRole('button', { name: 'Скопировать кг с прошлой недели' }).click()

  await expect(block.getByLabel('Вес, упражнение 1, подход 1', { exact: true })).toHaveValue('25')
  await expect(block.getByLabel('Вес, упражнение 1, подход 2', { exact: true })).toHaveValue('30')
  await expect(block.getByLabel('Вес, упражнение 1, подход 3', { exact: true })).toHaveValue('35')
  await expect(block.getByLabel('Повторы, упражнение 1, подход 1', { exact: true })).toHaveValue('')
})

test('можно добавить несколько тренировок и удалить тренировку', async ({ page }) => {
  await openApp(page)
  await createWorkout(page)
  await page.getByRole('button', { name: 'Добавить тренировку' }).click()

  await expect(page.locator('.training-card')).toHaveCount(2)
  await expect(page.locator('.training-card').nth(1)).toContainText('Тренировка 2')

  const second = await openWorkout(page, 'Тренировка 2')
  await second.getByRole('button', { name: 'Удалить тренировку «Тренировка 2»' }).click()

  await expect(page.getByRole('dialog', { name: 'Тренировка 2' })).toHaveCount(0)
  await expect(page.locator('.training-card')).toHaveCount(1)
})
