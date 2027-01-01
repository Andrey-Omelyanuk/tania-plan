import { expect, test, type Locator, type Page } from '@playwright/test'
import { card, openApp, openPeriods, openTab, waitForSaved } from './helpers'

const unscheduled = (page: Page) => page.getByRole('region', { name: 'Задачи дня без времени' })

async function openSchedule(page: Page) {
  await openTab(page, 'Шаблоны')
  await page.getByRole('radiogroup', { name: 'Раздел шаблонов' }).getByRole('radio', { name: 'Расписание', exact: true }).click()
}

async function openNewSchedule(page: Page) {
  await page.getByRole('button', { name: 'Добавить в расписание' }).click()
  return page.getByRole('dialog', { name: 'Новое расписание' })
}

async function saveNewSchedule(page: Page, fill: (dialog: Locator) => Promise<void>) {
  const dialog = await openNewSchedule(page)
  await fill(dialog)
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(dialog).toBeHidden()
}

test('во вкладке «Шаблоны» есть раздел «Расписание»', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Шаблоны')
  const sections = page.getByRole('radiogroup', { name: 'Раздел шаблонов' })
  await expect(sections.getByRole('radio', { name: 'Шаблоны', exact: true })).toBeVisible()
  await sections.getByRole('radio', { name: 'Расписание', exact: true }).click()

  await expect(page.getByText('Расписания пока нет')).toBeVisible()
})

test('в расписании можно добавить ежедневную задачу', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })

  await expect(page.getByRole('status')).toHaveText('Расписание добавлено')
  const card = page.locator('.schedule-card')
  await expect(card).toContainText('Зарядка')
  await expect(card).toContainText('Ежедневно')
  await expect(card.getByRole('switch', { name: 'Расписание «Зарядка»' })).toBeChecked()
})

test('ежедневная задача из расписания появляется в текущем дне', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })

  await openTab(page, 'День')

  await expect(unscheduled(page)).toContainText('Зарядка')
})

test('ежедневная задача из расписания появляется на следующий день и не дублируется в один день', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })
  await openTab(page, 'День')
  await unscheduled(page).getByRole('button', { name: 'Не выполнена: Зарядка' }).click()
  await waitForSaved(page, '"notDone": true')

  await page.clock.setFixedTime(new Date('2026-11-10T08:00:00+03:00'))
  await page.reload()

  await expect(unscheduled(page).locator('.task-row')).toHaveCount(1)
  await expect(unscheduled(page)).toContainText('Зарядка')

  await page.reload()
  await expect(unscheduled(page).locator('.task-row')).toHaveCount(1)
})

test('еженедельное расписание создаёт задачу в выбранный день недели', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Совещание')
    await dialog.getByRole('radiogroup', { name: 'Повторение' }).getByRole('radio', { name: 'Еженедельно', exact: true }).click()
    const days = dialog.getByRole('group', { name: 'Дни недели' })
    await days.getByRole('button', { name: 'Пн', exact: true }).click()
    await days.getByRole('button', { name: 'Ср', exact: true }).click()
  })
  await expect(page.locator('.schedule-card')).toContainText('Еженедельно: Ср')

  await openTab(page, 'День')
  await expect(unscheduled(page)).toHaveCount(0)
  await waitForSaved(page, 'Совещание')

  await page.clock.setFixedTime(new Date('2026-11-11T08:00:00+03:00'))
  await page.reload()
  await expect(unscheduled(page)).toContainText('Совещание')
})

test('ежемесячное расписание создаёт задачу в выбранный день месяца', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Отчёт')
    await dialog.getByRole('radiogroup', { name: 'Повторение' }).getByRole('radio', { name: 'Ежемесячно', exact: true }).click()
    await dialog.getByLabel('День месяца').fill('7')
  })
  await expect(page.locator('.schedule-card')).toContainText('Ежемесячно, 7-го числа')

  await openTab(page, 'День')
  await expect(unscheduled(page)).toHaveCount(0)
  await waitForSaved(page, 'Отчёт')

  await page.clock.setFixedTime(new Date('2026-12-07T08:00:00+03:00'))
  await page.reload()
  await expect(unscheduled(page)).toContainText('Отчёт')
})

test('расписание можно выключить и снова включить', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })
  await openTab(page, 'День')
  await unscheduled(page).getByRole('button', { name: 'Не выполнена: Зарядка' }).click()
  await waitForSaved(page, '"notDone": true')

  await openSchedule(page)
  await page.getByRole('switch', { name: 'Расписание «Зарядка»' }).uncheck()
  await expect(page.getByRole('status')).toHaveText('Расписание выключено')
  await waitForSaved(page, '"enabled": false')

  await page.clock.setFixedTime(new Date('2026-11-10T08:00:00+03:00'))
  await page.reload()
  await expect(unscheduled(page)).toHaveCount(0)

  await openSchedule(page)
  await page.getByRole('switch', { name: 'Расписание «Зарядка»' }).check()
  await expect(page.getByRole('status')).toHaveText('Расписание включено')
  await openTab(page, 'День')
  await expect(unscheduled(page)).toContainText('Зарядка')
})

test('расписание можно изменить', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })

  await page.getByRole('button', { name: 'Изменить расписание «Зарядка»' }).click()
  const dialog = page.getByRole('dialog', { name: 'Изменить расписание' })
  await dialog.getByLabel('Название').fill('Утренняя зарядка')
  await dialog.getByLabel('Интервал').fill('2')
  await dialog.getByRole('button', { name: 'Сохранить' }).click()

  await expect(page.getByRole('status')).toHaveText('Расписание сохранено')
  const card = page.locator('.schedule-card')
  await expect(card).toContainText('Утренняя зарядка')
  await expect(card).toContainText('Каждые 2 дня')
})

test('расписание можно удалить', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
  })

  await page.getByRole('button', { name: 'Удалить расписание «Зарядка»' }).click()
  const confirm = page.getByRole('dialog', { name: 'Удалить расписание?' })
  await confirm.getByRole('button', { name: 'Удалить' }).click()

  await expect(page.getByRole('status')).toHaveText('Расписание удалено')
  await expect(page.locator('.schedule-card')).toHaveCount(0)
  await expect(page.getByText('Расписания пока нет')).toBeVisible()
  await openTab(page, 'День')
  await expect(unscheduled(page)).toContainText('Зарядка')
})

test('повторяющуюся задачу можно поставить на время', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Зарядка')
    await dialog.getByRole('switch').check()
    await dialog.getByLabel('Начало').fill('07:30')
    await dialog.getByLabel('Минут').fill('20')
  })

  await expect(page.locator('.schedule-card')).toContainText('Ежедневно · 07:30')
  await openTab(page, 'День')
  await expect(card(page, 'Зарядка')).toContainText('07:30–07:50')
})

test('задача из еженедельного расписания видна в последующих неделях', async ({ page }) => {
  await openApp(page)
  await openSchedule(page)
  await saveNewSchedule(page, async (dialog) => {
    await dialog.getByLabel('Название').fill('Совещание')
    await dialog.getByRole('radiogroup', { name: 'Повторение' }).getByRole('radio', { name: 'Еженедельно', exact: true }).click()
  })

  await openPeriods(page, 'Неделя')
  const calendar = page.getByRole('group', { name: 'Календарь недели' })
  await page.getByRole('button', { name: 'Вперёд' }).click()

  const monday = calendar.getByRole('button', { name: /^16 ноября,/ })
  await expect(monday).toHaveAccessibleName(/1 задача$/)
  await expect(page.locator('.week-day[data-date="2026-11-16"]')).toContainText('Совещание')

  await page.getByRole('button', { name: 'Назад' }).click()
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(calendar.getByRole('button', { name: /^16 ноября,/ })).toHaveAccessibleName(/1 задача$/)
  await expect(page.locator('.week-day[data-date="2026-11-16"]')).toContainText('Совещание')
})
