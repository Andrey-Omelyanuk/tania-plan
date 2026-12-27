import { expect, test, type Page } from '@playwright/test'
import { openApp, openTab, openUnscheduledTask, quickAdd } from './helpers'

const unscheduled = (page: Page) => page.getByRole('region', { name: 'Задачи дня без времени' })

test('срок, план и факт скрыты в карточке под «Подробнее»', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await expect(sheet.getByLabel('Название')).toBeVisible()
  await expect(sheet.getByTestId('planned')).toBeHidden()
  await expect(sheet.getByTestId('actual')).toBeHidden()
  await expect(sheet.locator('.detail__facts').getByText('Срок', { exact: true })).toBeHidden()
  await expect(sheet.locator('.detail__facts').getByText('В плане', { exact: true })).toBeHidden()
})

test('нажатие на «Подробнее» показывает срок, план, факт и процент', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  await sheet.locator('summary').click()

  await expect(sheet.locator('.detail__facts').getByText('Срок', { exact: true })).toBeVisible()
  await expect(sheet).toContainText('9 ноября 2026')
  await expect(sheet.getByTestId('planned')).toBeVisible()
  await expect(sheet.getByTestId('actual')).toBeVisible()
  await expect(sheet.getByRole('progressbar', { name: 'Выполнение' })).toBeVisible()
})

test('нажатие на задачу сразу показывает кнопки действий', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const sheet = await openUnscheduledTask(page, 'Позвонить')

  for (const name of ['Начать трекинг', 'Подзадача', 'В шаблон', 'Удалить', 'Сохранить']) {
    await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(sheet.getByRole('button', { name: 'Изменить' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Выполнено' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Не выполнена' })).toHaveCount(0)
})

test('у задачи в списке есть кнопки «Выполнить», «Не выполнена» и «Удалить» без открытия карточки', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')

  await expect(unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' })).toBeVisible()
  await expect(unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' })).toBeVisible()
  await expect(unscheduled(page).getByRole('button', { name: 'Удалить: Позвонить' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('«Выполнить» в списке отмечает задачу выполненной', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' }).click()

  const ask = page.getByRole('dialog', { name: 'Сколько времени заняло?' })
  await expect(ask).toBeVisible()
  await ask.getByLabel('Минут').fill('15')
  await ask.getByRole('button', { name: 'Выполнено' }).click()

  await expect(page.getByRole('status')).toHaveText('Задача выполнена')
  await expect(unscheduled(page)).toContainText('выполнена')
  await expect(unscheduled(page).getByRole('button', { name: 'Выполнить: Позвонить' })).toHaveCount(0)
})

test('«Не выполнена» в списке отмечает задачу невыполненной', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' }).click()

  await expect(page.getByRole('status')).toHaveText('Отмечено как не выполнена')
  await expect(unscheduled(page)).toContainText('не выполнена')
  await expect(unscheduled(page).getByRole('button', { name: 'Не выполнена: Позвонить' })).toHaveCount(0)
})

test('«Удалить» в списке спрашивает подтверждение и удаляет задачу', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  await unscheduled(page).getByRole('button', { name: 'Удалить: Позвонить' }).click()

  const confirm = page.getByRole('dialog', { name: 'Удалить задачу?' })
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Удалить' }).click()

  await expect(confirm).toBeHidden()
  await expect(page.getByRole('status')).toHaveText('Задача удалена')
  await expect(unscheduled(page)).toHaveCount(0)
})

test('быстрые действия есть и в списках «Периодов»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Периоды')
  await page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true }).click()
  await quickAdd(page, 'Отчёт')

  const list = page.getByRole('region', { name: 'Задачи недели' })
  await expect(list.getByRole('button', { name: 'Выполнить: Отчёт' })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Не выполнена: Отчёт' })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Удалить: Отчёт' })).toBeVisible()
})
