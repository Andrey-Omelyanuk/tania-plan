import { expect, test, type Page } from '@playwright/test'
import { addTask, card, openApp, openMode, openPeriods, openTab, openUnscheduledTask, quickAdd } from './helpers'

async function openFamily(page: Page, tab: 'Бюджет' | 'Здоровье и питомцы' | 'Отношения' | 'Быт' | 'События') {
  await openTab(page, 'Обзор')
  if (tab === 'Бюджет') {
    await page.locator('.module-tile[data-widget="family"]').getByRole('button', { name: 'Бюджет', exact: true }).click()
    return
  }
  await page.locator('.module-tile[data-widget="family"] .module-tile__main').click()
  await page.getByRole('button', { name: 'Открыть модуль «Семья»' }).click()
  await page.getByRole('tab', { name: tab, exact: true }).click()
}

test('время в карточке и статистике показывается как «1ч 5м», а не «65 мин»', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Длинная', start: '08:00', minutes: 90 })

  await card(page, 'Длинная').getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward(65 * 60 * 1000)
  await expect(card(page, 'Длинная')).toContainText('1ч 5м')

  await card(page, 'Длинная').click()
  const sheet = page.getByRole('dialog', { name: 'Длинная' })
  await sheet.getByRole('button', { name: 'Изменить', exact: true }).click()
  await expect(sheet.getByRole('button', { name: '1ч 30м', exact: true })).toBeVisible()
  await sheet.getByRole('button', { name: 'Отмена', exact: true }).click()
  await sheet.locator('summary').click()
  await expect(sheet.getByTestId('planned')).toHaveText('1ч 30м')
  await expect(sheet.getByTestId('actual')).toHaveText('1ч 5м')
})

test('на круглых часах есть легенда цветов и подпись дуги сна', async ({ page }) => {
  await openApp(page)
  await page.getByRole('radiogroup', { name: 'Вид дня' }).getByRole('radio', { name: 'Круглые часы' }).click()

  const legend = page.getByLabel('Обозначения на циферблате')
  await expect(legend).toContainText('Выполнено')
  await expect(legend).toContainText('Пропуск')
  await expect(legend).toContainText('Ночь 23:00–07:00')
  await expect(page.locator('.clock__night-label')).toHaveText('ночь')
  await expect(page.locator('.clock__night')).toBeVisible()
})

test('карточка задачи показывает человекочитаемый дедлайн и важность с коэффициентом', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Позвонить')
  const region = page.getByRole('region', { name: 'Задачи дня без времени' })

  await expect(region).toContainText('Дедлайн: сегодня')
  await expect(region).toContainText('Обычная ×1')
  await expect(region).not.toContainText('День до')

  const sheet = await openUnscheduledTask(page, 'Позвонить')
  await sheet.getByRole('radiogroup', { name: 'Важность' }).getByRole('radio', { name: 'Важная', exact: true }).click()
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(region).toContainText('Важная ×2')
})

test('на «Периодах» подсказка добавления зависит от горизонта, а в пустом состоянии есть CTA', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')

  await expect(page.getByLabel('Новая задача', { exact: true })).toHaveAttribute('placeholder', 'Новая задача на неделю')
  await expect(page.getByRole('button', { name: 'Добавить задачу на неделю' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Перенести хвосты с прошлой недели' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Добавить задачу на неделю' }).click()
  await expect(page.getByLabel('Новая задача', { exact: true })).toBeFocused()

  const horizons = page.getByRole('radiogroup', { name: 'Горизонт' })
  await horizons.getByRole('radio', { name: 'Месяц', exact: true }).click()
  await expect(page.getByLabel('Новая задача', { exact: true })).toHaveAttribute('placeholder', 'Новая задача на месяц')
  await horizons.getByRole('radio', { name: 'Год', exact: true }).click()
  await expect(page.getByLabel('Новая задача', { exact: true })).toHaveAttribute('placeholder', 'Новая задача на год')
  await horizons.getByRole('radio', { name: 'День', exact: true }).click()
  await expect(page.getByLabel('Новая задача', { exact: true })).toHaveAttribute('placeholder', 'Новая задача на день')
  await expect(page.getByRole('button', { name: 'Добавить задачу на день' })).toBeVisible()
})

test('хвосты с прошлой недели переносятся в пустую неделю', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Хвост', horizon: 'Неделя', due: '2026-11-06' })
  await openPeriods(page, 'Неделя')
  await expect(page.getByText('Задач на этот период нет')).toBeVisible()
  const list = page.getByRole('region', { name: 'Задачи недели' })
  await expect(list).not.toContainText('Хвост')

  await page.getByRole('button', { name: 'Перенести хвосты с прошлой недели' }).click()
  await expect(list).toContainText('Хвост')
})

test('кнопка переноса хвостов с прошлой недели видна только когда хвосты есть', async ({ page }) => {
  await openApp(page)
  await openPeriods(page, 'Неделя')
  await expect(page.getByRole('button', { name: 'Перенести хвосты с прошлой недели' })).toHaveCount(0)

  const activeStrip = page.getByRole('radiogroup', { name: 'Горизонт' }).getByRole('radio', { name: 'Неделя', exact: true })
  await activeStrip.click()
  await addTask(page, { title: 'Хвост', horizon: 'Неделя', due: '2026-11-06' })
  await openPeriods(page, 'Неделя')
  await expect(page.getByRole('button', { name: 'Перенести хвосты с прошлой недели' })).toBeVisible()
})

test('под датой в неделе подписано количество задач и есть тултип', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Позвонить', due: '2026-11-11' })
  await openPeriods(page, 'Неделя')

  const wednesday = page
    .getByRole('group', { name: 'Календарь недели' })
    .getByRole('button', { name: /11 ноября/ })
  await expect(wednesday.locator('.calendar__count')).toHaveText('1 задача')
  await expect(wednesday.locator('.calendar__count')).toHaveAttribute('title', '1 задача')
})

test('карточка тренировки показывает день в заголовке, прогресс и выделяет сегодняшнюю', async ({ page }) => {
  await openApp(page)
  await openMode(page, 'Тренинг')
  await page.getByRole('button', { name: 'Создать тренировку' }).click()

  const card = page.locator('.training-card')
  await expect(card).toContainText('Пн · Тренировка 1')
  await expect(card).toContainText('Неделя 1 из 1')
  await expect(card).toContainText('Запланировано')
  await expect(card).toHaveClass(/is-today/)
  await expect(card).toContainText('Сегодня')
})

test('бюджет без лимита показывает «лимит не задан» и даёт задать бюджет', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')

  await expect(page.locator('.budget-total__numbers')).toHaveText('Потрачено 0 ₽ · лимит не задан')
  await page.getByRole('button', { name: 'Задать бюджет' }).click()
  await page.getByLabel('Категория бюджета').selectOption('GROCERIES')
  await page.getByLabel('Лимит бюджета').fill('5000')
  await page.getByRole('button', { name: 'Сохранить бюджет' }).click()

  await expect(page.locator('.budget-total__numbers')).toContainText('Потрачено 0 ₽ / 5 000 ₽ / остаток 5 000 ₽')
  await expect(page.getByRole('progressbar', { name: 'Потрачено от плана' })).toBeVisible()
  await expect(page.locator('.budget-category').filter({ hasText: 'Продукты' })).toBeVisible()
  await expect(page.getByText(/Остальные \/ без лимита/)).toBeVisible()
})

test('кнопка «+ Расход» фокусирует форму, а лимит категории задаётся инлайн', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')

  await page.getByRole('button', { name: '+ Расход' }).click()
  await expect(page.getByLabel('Тип записи', { exact: true })).toHaveValue('EXPENSE')
  await expect(page.getByLabel('Название записи бюджета')).toBeFocused()
  await page.getByLabel('Название записи бюджета').fill('Продукты')
  await page.getByLabel('План, рублей').fill('1000')
  await page.getByLabel('Факт, рублей').fill('1200')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.budget-category').filter({ hasText: 'Продукты' })).toContainText(
    'Превышение на 200 ₽',
  )

  await page.locator('.budget-empty-categories summary').click()
  await page.getByRole('button', { name: 'Задать лимит: Транспорт' }).click()
  await page.getByLabel('Лимит категории Транспорт').fill('4000')
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.locator('.budget-category').filter({ hasText: 'Транспорт' })).toContainText('4 000 ₽')
})

test('вкладки семьи не обрезаются на узком экране', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await openApp(page)
  await openFamily(page, 'Бюджет')
  const tabs = page.getByRole('tablist', { name: 'Разделы семьи' })
  const fits = await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth)
  expect(fits).toBe(true)
  for (const tab of await tabs.getByRole('tab').all()) {
    expect(await tab.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  }
})

test('в пустом пульсе есть CTA, подсказка настроения и серый скелет графика', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Отношения')

  await expect(page.getByRole('button', { name: 'Заполнить чек-ин' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Оценить 1–5' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Здесь появится тренд пульса/ })).toBeVisible()
  await expect(page.getByText('Чек-ин — это заметка о неделе, а не оценка близких')).toBeVisible()

  await page.getByRole('button', { name: 'Оценить 1–5' }).click()
  await expect(page.getByRole('radio', { name: 'Настроение 1' })).toBeFocused()
})

test('статистика показывает динамику за период, а не четыре карточки дня', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Отчёт', start: '08:00', minutes: 60 })
  await card(page, 'Отчёт').getByRole('button', { name: 'Начать трекинг' }).click()
  await page.clock.fastForward('25:00')
  await card(page, 'Отчёт').getByRole('button', { name: 'Остановить трекинг' }).click()
  await openMode(page, 'Статистика')

  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio')).toHaveText([
    'Неделя',
    'Месяц',
    'Год',
  ])
  await expect(page.getByRole('radiogroup', { name: 'Период' }).getByRole('radio', { name: 'Неделя', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.getByTestId('stats')).toContainText('Баллы25')
  await expect(page.locator('.stats .stat-card')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'График план и факт' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Тренд баллов' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Серия выполнения' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Сравнение периодов' })).toBeVisible()

  const planBucket = page.getByRole('region', { name: 'График план и факт' }).locator('.chart-bucket').first()
  await planBucket.click()
  await expect(page.getByRole('region', { name: 'График план и факт' }).locator('.chart-tooltip')).toContainText('план')
})

test('карточка блога после создания поста показывает цель, визуальный ритм и быстрые кнопки', async ({ page }) => {
  await openApp(page)
  await openTab(page, 'Обзор')
  await page.locator('.module-tile[data-widget="blog"] .module-tile__main').click()
  const blog = page.locator('section[aria-label="Подробности: Прогресс по блогу"]')

  await blog.getByRole('button', { name: 'Создать первый пост' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Монтаж')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByRole('button', { name: 'Назад' }).click()

  await expect(blog.getByRole('button', { name: '+ Идея' })).toBeVisible()
  await expect(blog.getByRole('button', { name: '+ Монтаж' })).toBeVisible()
  await expect(blog.getByRole('button', { name: 'Задать цель' })).toBeVisible()
  await expect(blog.locator('.blog-rhythm__bar')).toHaveCount(4)
  const inactive = await blog.locator('.blog-rhythm__bar.is-active').count()
  expect(inactive).toBe(0)

  await blog.getByRole('button', { name: 'Задать цель' }).click()
  await page.getByRole('textbox', { name: 'Цель публикаций' }).fill('4')
  await page.getByRole('button', { name: 'Сохранить цель' }).click()
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(blog.locator('.dash-metric').filter({ hasText: 'Опубликовано / цель' })).toContainText('0/4')
})

test('заполненная тренировка показывает «Выполнено», даже если день тренировки уже прошёл', async ({ page }) => {
  await openApp(page, new Date('2026-11-11T08:00:00+03:00'))
  await openMode(page, 'Тренинг')
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
  await page.locator('.training-card').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Название тренировки').fill('Бег')
  for (let set = 1; set <= 3; set += 1) {
    await dialog.getByLabel(`Вес, упражнение 1, подход ${set}`, { exact: true }).fill('20')
    await dialog.getByLabel(`Повторы, упражнение 1, подход ${set}`, { exact: true }).fill('8')
  }
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click()

  const card = page.locator('.training-card').filter({ hasText: 'Бег' })
  await expect(card).toContainText('Выполнено')
  await expect(card).not.toContainText('Пропущено')
  await expect(card).toContainText('100%')
})

test('бюджет задаётся отдельно на день, неделю и месяц', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')

  const period = page.getByRole('radiogroup', { name: 'Период бюджета' })
  await period.getByRole('radio', { name: 'Неделя', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toHaveText('Потрачено 0 ₽ · лимит не задан')
  await page.getByRole('button', { name: 'Задать бюджет' }).click()
  await page.getByLabel('Категория бюджета').selectOption('GROCERIES')
  await page.getByLabel('Лимит бюджета').fill('5000')
  await page.getByRole('button', { name: 'Сохранить бюджет' }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('/ 5 000 ₽')

  await period.getByRole('radio', { name: 'Месяц', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toHaveText('Потрачено 0 ₽ · лимит не задан')
  await period.getByRole('radio', { name: 'Неделя', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('/ 5 000 ₽')

  await page.getByLabel('Название записи бюджета').fill('Продукты')
  await page.getByLabel('Факт, рублей').fill('700')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('Потрачено 700 ₽ / 5 000 ₽ / остаток 4 300 ₽')

  await period.getByRole('radio', { name: 'День', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toHaveText('Потрачено 700 ₽ · лимит не задан')
  await page.getByRole('button', { name: 'Задать бюджет' }).click()
  await page.getByLabel('Лимит бюджета').fill('1000')
  await page.getByRole('button', { name: 'Сохранить бюджет' }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('Потрачено 700 ₽ / 1 000 ₽ / остаток 300 ₽')
})

test('в новую календарную неделю заполненная тренировка снова «Запланировано»', async ({ page }) => {
  await openApp(page, new Date('2026-12-30T08:00:00+03:00'))
  await openMode(page, 'Тренинг')
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
  await page.locator('.training-card').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Название тренировки').fill('Бег')
  for (let set = 1; set <= 3; set += 1) {
    await dialog.getByLabel(`Вес, упражнение 1, подход ${set}`, { exact: true }).fill('20')
    await dialog.getByLabel(`Повторы, упражнение 1, подход ${set}`, { exact: true }).fill('8')
  }
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(page.locator('.training-card').filter({ hasText: 'Бег' })).toContainText('Выполнено')

  await page.clock.setFixedTime(new Date('2027-01-04T08:00:00+03:00'))
  await page.reload()
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible()
  await openMode(page, 'Тренинг')

  const card = page.locator('.training-card').filter({ hasText: 'Бег' })
  await expect(card).toContainText('Запланировано')
  await expect(card).not.toContainText('Выполнено')
  await expect(card).toContainText('Неделя 2 из 2')
})

test('введённый один подход в текущую неделю показывает «Выполнено» для вторника', async ({ page }) => {
  await openApp(page, new Date('2026-12-30T08:00:00+03:00'))
  await openMode(page, 'Тренинг')
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
  await page.locator('.training-card').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Название тренировки').fill('Бег')
  await dialog.getByLabel('День недели', { exact: true }).selectOption({ label: 'Вт' })
  await dialog.getByLabel('Вес, упражнение 1, подход 1', { exact: true }).fill('30')
  await dialog.getByLabel('Повторы, упражнение 1, подход 1', { exact: true }).fill('5')
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click()

  const card = page.locator('.training-card').filter({ hasText: 'Бег' })
  await expect(card).toContainText('Вт · Бег')
  await expect(card).toContainText('Выполнено')
  await expect(card).not.toContainText('Запланировано')
  await expect(card).not.toContainText('Пропущено')
})

test('подзадачи остаются привязанными к основной задаче с временем и не попадают в «Без времени»', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Утро')
  const sheet = await openUnscheduledTask(page, 'Утро')
  await sheet.getByRole('button', { name: 'Подзадача' }).click()
  const input = sheet.getByLabel('Новая подзадача')
  await input.fill('Душ')
  await input.press('Enter')
  await sheet.getByRole('switch').check()
  await sheet.getByLabel('Дата в сетке').fill('2026-11-09')
  await sheet.getByLabel('Начало').fill('09:00')
  await sheet.getByLabel('Минут').fill('60')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(sheet).toBeHidden()

  await expect(page.getByRole('region', { name: 'Задачи дня без времени' })).toHaveCount(0)
  await expect(card(page, 'Утро')).toBeVisible()

  await page.getByRole('radiogroup', { name: 'Вид дня' }).getByRole('radio', { name: 'Круглые часы' }).click()
  const clockRow = page.getByTestId('clock-list').getByRole('button', { name: /^Утро,/ })
  await expect(clockRow).toContainText('Душ')
  await clockRow.click()
  await expect(page.getByRole('dialog', { name: 'Утро' }).locator('.subtasks')).toContainText('Душ')
})

test('общий бюджет задаётся через категорию «Общий» на месяц', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')

  await page.getByRole('button', { name: 'Задать бюджет' }).click()
  const setupCategory = page.getByLabel('Категория бюджета')
  await expect(setupCategory).toHaveValue('GENERAL')
  await expect(setupCategory.locator('option').first()).toHaveText('Общий')
  await page.getByLabel('Лимит бюджета').fill('5000')
  await page.getByRole('button', { name: 'Сохранить бюджет' }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('Потрачено 0 ₽ / 5 000 ₽ / остаток 5 000 ₽')

  await page.getByLabel('Название записи бюджета').fill('Продукты')
  await page.getByLabel('Факт, рублей').fill('700')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText('Потрачено 700 ₽ / 5 000 ₽ / остаток 4 300 ₽')
  await expect(page.locator('.budget-category').filter({ hasText: 'Продукты' })).toContainText('без лимита')

  await page.getByRole('radiogroup', { name: 'Период бюджета' }).getByRole('radio', { name: 'Неделя', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toHaveText('Потрачено 700 ₽ · лимит не задан')
})

test('выполнение задачи с идущим трекингом показывает время и ставит её в расписание', async ({ page }) => {
  await openApp(page)
  await quickAdd(page, 'Уборка')
  const sheet = await openUnscheduledTask(page, 'Уборка')
  await sheet.getByRole('button', { name: 'Начать трекинг' }).click()
  await expect(sheet.getByTestId('tracking-elapsed')).toContainText('0м')
  await page.clock.fastForward(30_000)
  await sheet.getByRole('button', { name: 'Закрыть' }).click()

  const unscheduled = page.getByRole('region', { name: 'Задачи дня без времени' })
  await unscheduled.getByRole('button', { name: 'Выполнить: Уборка' }).click()

  await expect(page.getByRole('dialog', { name: 'Сколько времени заняло?' })).toHaveCount(0)
  await expect(unscheduled).toHaveCount(0)
  const taskCard = card(page, 'Уборка')
  await expect(taskCard).toBeVisible()
  await expect(taskCard).toContainText('08:00–08:01')
  await expect(taskCard).toContainText('1м')
  await expect(taskCard).toHaveClass(/is-completed/)
})

test('колонка «Ориентир» сужается под короткий текст и расширяется под длинный', async ({ page }) => {
  await openApp(page)
  await openMode(page, 'Тренинг')
  await page.getByRole('button', { name: 'Создать тренировку' }).click()
  await page.locator('.training-card').click()
  const dialog = page.getByRole('dialog')
  const header = dialog.getByRole('columnheader', { name: 'Ориентир' })
  const comment = dialog.getByLabel('Ориентир упражнения 1', { exact: true })

  const emptyWidth = (await header.boundingBox())!.width
  expect(emptyWidth).toBeLessThan(84)

  await comment.fill('Спина ровно')
  let mediumWidth = 0
  await expect
    .poll(async () => {
      mediumWidth = (await header.boundingBox())!.width
      return mediumWidth
    })
    .toBeGreaterThan(emptyWidth)
  expect(mediumWidth).toBeLessThan(108)

  await comment.fill('Очень длинный ориентир для упражнения на несколько слов и строк')
  let longWidth = 0
  await expect
    .poll(async () => {
      longWidth = (await header.boundingBox())!.width
      return longWidth
    })
    .toBeGreaterThan(mediumWidth)
  expect(longWidth).toBeLessThanOrEqual(172)
})

test('на экране дня задачи без времени идут после ленты и циферблата', async ({ page }) => {
  await openApp(page)
  await addTask(page, { title: 'Встреча', start: '09:00', minutes: 30 })
  await quickAdd(page, 'Без времени')

  const follows = (first: string, second: string) =>
    page.evaluate(
      ([a, b]) => {
        const firstEl = document.querySelector(a!)
        const secondEl = document.querySelector(b!)
        return Boolean(
          firstEl &&
            secondEl &&
            firstEl.compareDocumentPosition(secondEl) & Node.DOCUMENT_POSITION_FOLLOWING,
        )
      },
      [first, second],
    )

  expect(await follows('[data-testid="timeline"]', 'section[aria-label="Задачи дня без времени"]')).toBe(true)
  await page.getByRole('radiogroup', { name: 'Вид дня' }).getByRole('radio', { name: 'Круглые часы' }).click()
  expect(await follows('[data-testid="clock"]', 'section[aria-label="Задачи дня без времени"]')).toBe(true)
  expect(await follows('[data-testid="clock-list"]', 'section[aria-label="Задачи дня без времени"]')).toBe(true)
})

test('плитка семьи показывает только ближайшее и сразу открывает бюджет', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')
  await page.getByLabel('Тип записи', { exact: true }).selectOption('PAYMENT')
  await page.getByLabel('Название записи бюджета').fill('Интернет')
  await page.getByLabel('Сумма платежа').fill('700')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await page.getByRole('button', { name: 'Назад' }).click()

  const familyTile = page.locator('.module-tile[data-widget="family"]')
  const summaries = familyTile.locator('.module-tile__summary')
  await expect(summaries).toHaveCount(1)
  await expect(summaries).toContainText('Интернет')
  await familyTile.getByRole('button', { name: 'Бюджет', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Семья' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Бюджет', exact: true })).toHaveAttribute('aria-selected', 'true')
})
