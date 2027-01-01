import { expect, test, type Page } from '@playwright/test'
import { openApp, openTab, waitForSaved } from './helpers'

async function openDashboard(page: Page) {
  await openTab(page, 'Обзор')
}

async function expandWidget(page: Page, widget: 'blog' | 'family') {
  const title = widget === 'blog' ? 'Прогресс по блогу' : 'Семья'
  const details = page.locator(`section[aria-label="Подробности: ${title}"]`)
  if ((await details.count()) === 0) {
    await page.locator(`.module-tile[data-widget="${widget}"] .module-tile__main`).click()
  }
  await expect(details).toBeVisible()
  return details
}

async function openBlog(page: Page) {
  await openDashboard(page)
  const details = await expandWidget(page, 'blog')
  await details.getByRole('button', { name: 'Открыть модуль «Прогресс по блогу»' }).click()
}

async function openFamily(page: Page, tab: 'Бюджет' | 'Здоровье и питомцы' | 'Отношения' | 'Быт' | 'События') {
  await openDashboard(page)
  if (tab === 'Бюджет') {
    await page.locator('.module-tile[data-widget="family"]').getByRole('button', { name: 'Бюджет', exact: true }).click()
    return
  }
  const details = await expandWidget(page, 'family')
  await details.getByRole('button', { name: 'Открыть модуль «Семья»' }).click()
  await page.getByRole('tab', { name: tab, exact: true }).click()
}

test('на дашборде сверху «Сегодня», ниже плитки «Прогресс по блогу» и «Семья» рядом', async ({ page }) => {
  await openApp(page)
  await openDashboard(page)

  await expect(page.getByRole('heading', { name: 'Сегодня' })).toBeVisible()
  const blog = page.locator('.module-tile[data-widget="blog"]')
  const family = page.locator('.module-tile[data-widget="family"]')
  await expect(blog).toBeVisible()
  await expect(family).toBeVisible()
  const blogBox = (await blog.boundingBox())!
  const familyBox = (await family.boundingBox())!
  expect(Math.abs(blogBox.y - familyBox.y)).toBeLessThan(4)
  expect(blogBox.x).toBeLessThan(familyBox.x)
  await expect(blog).toContainText('Постов пока нет')
  await expect(family).toContainText('Бюджет')

  const blogDetails = await expandWidget(page, 'blog')
  await expect(blogDetails.getByRole('button', { name: 'Создать первый пост' })).toBeVisible()
  const familyDetails = await expandWidget(page, 'family')
  await expect(familyDetails).toContainText('Здоровье и питомцы')
  await expect(familyDetails).toContainText('Отношения')
  await expect(familyDetails).toContainText('Быт')
  await expect(familyDetails).toContainText('События семьи')
})

test('плитки дашборда разворачивают карточку вниз и сворачиваются', async ({ page }) => {
  await openApp(page)
  await openDashboard(page)
  const blogTile = page.locator('.module-tile[data-widget="blog"]')
  const details = page.locator('section[aria-label="Подробности: Прогресс по блогу"]')

  await expect(details).toHaveCount(0)
  await blogTile.locator('.module-tile__main').click()
  await expect(details).toBeVisible()
  await details.getByRole('button', { name: 'Свернуть виджет «Прогресс по блогу»' }).click()
  await expect(details).toHaveCount(0)
  await blogTile.locator('.module-tile__main').click()
  await expect(details).toBeVisible()
})

test('быстрые действия блога «+ Идея» и «+ Монтаж» на дашборде создают пост', async ({ page }) => {
  await openApp(page)
  await openDashboard(page)
  const blog = await expandWidget(page, 'blog')

  await blog.getByRole('button', { name: 'Создать первый пост' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Первый монтаж')
  await expect(dialog.getByRole('radio', { name: 'Монтаж' })).toHaveAttribute('aria-checked', 'true')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await page.getByRole('button', { name: 'Назад' }).click()

  await expect(blog.locator('.dash-metric').filter({ hasText: 'Бэклог' })).toContainText('0')
  await blog.getByRole('button', { name: '+ Идея' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Идея с дашборда')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.locator('.blog-card').filter({ hasText: 'Идея с дашборда' })).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(blog.locator('.dash-metric').filter({ hasText: 'Бэклог' })).toContainText('1')
})

test('модуль блога открывается и показывает канбан, календарь, ритм, цель, бэклог и график', async ({ page }) => {
  await openApp(page)
  await openBlog(page)

  await expect(page.getByRole('heading', { name: 'Прогресс по блогу' })).toBeVisible()
  const kanban = page.locator('section[aria-label="Канбан блога"]')
  await expect(kanban.locator('.blog-column__head')).toHaveText(['Идея0', 'Монтаж0', 'Опубликовано0'])
  await expect(page.getByRole('group', { name: 'Календарь публикаций месяца' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Heatmap публикаций по неделям' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Кольцо прогресса цели' })).toBeVisible()
  await expect(page.locator('section[aria-label="Бэклог идей"]')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Накопительный график постов и слов' })).toBeVisible()
  await expect(page.getByLabel('Поиск по блогу')).toBeVisible()
  await expect(page.getByLabel('Фильтр по тегу')).toBeVisible()
})

test('в блоге можно создать пост с тегами, дедлайном, словами и ссылкой и сменить статус', async ({ page }) => {
  await openApp(page)
  await openBlog(page)
  await page.getByRole('button', { name: 'Новый пост' }).click()
  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Заголовок поста').fill('Мой первый пост')
  await dialog.getByRole('radio', { name: 'Монтаж' }).click()
  await dialog.getByLabel('Теги поста').fill('жизнь, тест')
  await dialog.getByLabel('Дедлайн поста').fill('2026-11-12')
  await expect(dialog.getByLabel('Количество слов')).toHaveCount(0)
  await expect(dialog.getByLabel('Ссылка на пост')).toHaveCount(0)
  await expect(dialog.getByLabel('Просмотры')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()

  let card = page.locator('.blog-card').filter({ hasText: 'Мой первый пост' })
  await expect(card).not.toContainText('750 слов')
  await expect(card.getByRole('link', { name: 'Ссылка' })).toHaveCount(0)
  await expect(card.getByLabel('Новый пункт: Мой первый пост')).toBeVisible()

  await card.getByRole('button', { name: 'Мой первый пост', exact: true }).click()
  const editDialog = page.getByRole('dialog')
  await editDialog.getByRole('radio', { name: 'Опубликовано' }).click()
  await editDialog.getByLabel('Дата публикации').fill('2026-11-09')
  await editDialog.getByLabel('Количество слов').fill('750')
  await editDialog.getByLabel('Ссылка на пост').fill('https://example.com/post')
  await editDialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  card = page.locator('.blog-card').filter({ hasText: 'Мой первый пост' })
  await expect(card).toContainText('жизнь')
  await expect(card).toContainText('750 слов')
  await expect(card.getByRole('link', { name: 'Ссылка' })).toHaveAttribute('href', 'https://example.com/post')
  await expect(card).toContainText('вышел 09.11')

  await page.getByLabel('Поиск по блогу').fill('нет такого поста')
  await expect(page.locator('.blog-card').filter({ hasText: 'Мой первый пост' })).toHaveCount(0)
  await page.getByLabel('Поиск по блогу').fill('первый')
  await expect(page.locator('.blog-card').filter({ hasText: 'Мой первый пост' })).toBeVisible()
})

test('чек-лист идеи и монтажа добавляет отмеченные пункты в день и не показывает аналитику', async ({ page }) => {
  await openApp(page)
  await openBlog(page)

  await page.getByRole('button', { name: 'Новый пост' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Идея с чек-листом')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  const ideaCard = page.locator('.blog-card').filter({ hasText: 'Идея с чек-листом' })
  await expect(ideaCard).not.toContainText('слов')
  await expect(ideaCard.getByRole('link')).toHaveCount(0)
  await ideaCard.getByLabel('Новый пункт: Идея с чек-листом').fill('Придумать заголовок')
  await ideaCard.getByRole('button', { name: 'Добавить пункт: Идея с чек-листом' }).click()
  await ideaCard.getByRole('checkbox', { name: 'Отметить: Придумать заголовок' }).click()
  await expect(
    ideaCard.getByRole('checkbox', { name: 'Снять отметку: Придумать заголовок' }),
  ).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('button', { name: 'Новый пост' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Монтаж с чек-листом')
  await dialog.getByRole('radio', { name: 'Монтаж' }).click()
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()
  const montageCard = page.locator('.blog-card').filter({ hasText: 'Монтаж с чек-листом' })
  await expect(montageCard).not.toContainText('слов')
  await expect(montageCard.getByRole('link')).toHaveCount(0)
  await montageCard.getByLabel('Новый пункт: Монтаж с чек-листом').fill('Собрать обложку')
  await montageCard.getByRole('button', { name: 'Добавить пункт: Монтаж с чек-листом' }).click()
  await montageCard.getByRole('checkbox', { name: 'Отметить: Собрать обложку' }).click()
  await page.getByRole('button', { name: 'Назад' }).click()

  await openTab(page, 'День')
  const unscheduled = page.getByRole('region', { name: 'Задачи дня без времени' })
  await expect(unscheduled).toContainText('Придумать заголовок')
  await expect(unscheduled).toContainText('Собрать обложку')

  await openBlog(page)
  const uncheckedCard = page.locator('.blog-card').filter({ hasText: 'Идея с чек-листом' })
  await uncheckedCard.getByRole('checkbox', { name: 'Снять отметку: Придумать заголовок' }).click()
  await page.getByRole('button', { name: 'Назад' }).click()
  await openTab(page, 'День')
  await expect(unscheduled).not.toContainText('Придумать заголовок')
  await expect(unscheduled).toContainText('Собрать обложку')
})

test('цель блога сохраняется кольцом прогресса', async ({ page }) => {
  await openApp(page)
  await openBlog(page)

  await page.getByRole('textbox', { name: 'Цель публикаций' }).fill('4')
  await page.getByRole('button', { name: 'Сохранить цель' }).click()
  await expect(page.locator('.blog-ring__text')).toHaveText('0/4')
  await expect(page.locator('.blog-goal__label')).toContainText('0 из 4 постов в неделю')

  await page.getByRole('button', { name: 'Новый пост' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Пост к цели')
  await dialog.getByRole('radio', { name: 'Опубликовано' }).click()
  await dialog.getByLabel('Дата публикации').fill('2026-11-09')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()

  await expect(page.locator('.blog-ring__text')).toHaveText('1/4')
})

test('календарь публикаций и аналитика показывают пост с просмотрами', async ({ page }) => {
  await openApp(page)
  await openBlog(page)

  await page.getByRole('button', { name: 'Новый пост' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Заголовок поста').fill('Пост с аналитикой')
  await dialog.getByRole('radio', { name: 'Опубликовано' }).click()
  await dialog.getByLabel('Дата публикации').fill('2026-11-09')
  await dialog.getByLabel('Просмотры').fill('900')
  await dialog.getByLabel('Дочитываемость').fill('70')
  await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click()

  const day = page.locator('.blog-calendar__day[data-date="2026-11-09"]')
  await expect(day).toHaveAttribute('aria-label', /опубликовано: Пост с аналитикой/)
  await expect(page.getByRole('img', { name: 'Просмотры публикаций' })).toBeVisible()
  await expect(page.locator('.blog-analytics')).toContainText('900')
  await expect(page.locator('.blog-analytics')).toContainText('70%')
})

test('семейный модуль открывается с подмодулями и поиском', async ({ page }) => {
  await openApp(page)
  await openDashboard(page)
  const familyDetails = await expandWidget(page, 'family')
  await familyDetails.getByRole('button', { name: 'Открыть модуль «Семья»' }).click()

  await expect(page.getByRole('heading', { name: 'Семья' })).toBeVisible()
  const tabs = page.getByRole('tablist', { name: 'Разделы семьи' })
  await expect(tabs.getByRole('tab')).toHaveText(['Бюджет', 'Здоровье и питомцы', 'Отношения', 'Быт', 'События'])
  await expect(page.getByLabel('Поиск по семейным записям')).toBeVisible()

  await page.getByRole('tab', { name: 'Здоровье и питомцы', exact: true }).click()
  await expect(page.getByText('Здоровье и дела')).toBeVisible()
  await page.getByRole('tab', { name: 'Отношения', exact: true }).click()
  await expect(page.getByText('Пульс недели')).toBeVisible()
  await page.getByRole('tab', { name: 'Быт', exact: true }).click()
  await expect(page.getByText('Домашние дела')).toBeVisible()
  await page.getByRole('tab', { name: 'События', exact: true }).click()
  await expect(page.getByText('События семьи', { exact: true })).toBeVisible()
})

test('в бюджете можно добавить расход, платёж и оплатить его', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')

  await page.getByLabel('Категория', { exact: true }).selectOption('GROCERIES')
  await page.getByLabel('Название записи бюджета').fill('Продукты')
  await page.getByLabel('План, рублей').fill('1000')
  await page.getByLabel('Факт, рублей').fill('400')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await expect(page.locator('.budget-total__numbers')).toContainText(/400/)
  await expect(page.locator('.budget-total__numbers')).toContainText(/1\s?000/)
  await expect(page.locator('.budget-category').filter({ hasText: 'Продукты' })).toContainText(/400/)

  await page.getByLabel('Тип записи', { exact: true }).selectOption('PAYMENT')
  await page.getByLabel('Название записи бюджета').fill('Аренда')
  await page.getByLabel('Сумма платежа').fill('5000')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  const payments = page.locator('.budget-payments')
  await expect(payments).toContainText('Аренда')
  await payments.getByRole('button', { name: 'Оплатить' }).click()
  await expect(page.getByText('Обязательных платежей нет.')).toBeVisible()
  await expect(page.locator('.record-row').filter({ hasText: 'Аренда' })).toContainText('Оплачен')
})

test('в здоровье можно добавить повторяющееся событие и отметить выполненным', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Здоровье и питомцы')

  await page.getByLabel('Кто — событие здоровья').fill('Кот Барсик')
  await page.getByLabel('Тип события здоровья').selectOption('VACCINATION')
  await page.getByLabel('Дата события здоровья').fill('2026-11-09')
  await page.getByLabel('Повторение события здоровья').selectOption('MONTHLY')
  await page.getByLabel('Заметка к событию здоровья').fill('Ревакцинация')
  await page.getByRole('button', { name: 'Добавить событие' }).click()

  const match = page.locator('.health-row').filter({ hasText: 'Кот Барсик' })
  await expect(match).toContainText('Запланировано')
  await expect(match).toContainText('Ежемесячно')
  await match.getByRole('button', { name: 'Сделано' }).click()
  const rows = page.locator('.health-row').filter({ hasText: 'Кот Барсик' })
  await expect(rows).toHaveCount(2)
  await expect(rows.locator('.tag').filter({ hasText: 'Сделано' })).toHaveCount(1)
  await expect(rows.locator('.tag').filter({ hasText: 'Запланировано' })).toHaveCount(1)

  await page.getByLabel('Кто — событие здоровья').fill('Мама')
  await page.getByLabel('Дата события здоровья').fill('2026-11-08')
  await page.getByRole('button', { name: 'Добавить событие' }).click()
  await expect(page.locator('.health-row').filter({ hasText: 'Мама' })).toContainText('Просрочено')
})

test('в здоровье можно добавить прививку питомцу и отметить сделанной', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Здоровье и питомцы')

  await page.getByLabel('Имя питомца').fill('Барсик')
  await page.getByLabel('Название прививки').fill('Комплексная')
  await page.getByLabel('Срок прививки').fill('2026-11-09')
  await page.getByRole('button', { name: 'Добавить прививку' }).click()

  const row = page.locator('.record-row').filter({ hasText: 'Барсик: Комплексная' })
  await expect(row).toContainText('Запланировано')
  await row.getByRole('button', { name: 'Сделано' }).click()
  const updated = page.locator('.record-row').filter({ hasText: 'Барсик: Комплексная' })
  await expect(updated).toContainText('Сделано')
  await expect(updated).toContainText('следующая')
})

test('недельный чек-ин сохраняет заметки, ритуалы и показывает пульс', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Отношения')

  await page.getByRole('radio', { name: 'Настроение 5' }).click()
  await page.getByLabel('Что порадовало').fill('Ужин вместе')
  await page.getByLabel('Что хочу улучшить').fill('Меньше телефонов')
  await page.getByRole('textbox', { name: 'Планы на неделю' }).fill('Прогулка в парке')
  await page.getByRole('checkbox', { name: 'Совместный ужин' }).check()
  await page.getByRole('checkbox', { name: 'Прогулка' }).check()
  await page.getByRole('button', { name: 'Сохранить чек-ин' }).click()

  const summary = page.locator('.pulse-summary')
  await expect(summary).toContainText('5/5')
  await expect(summary).toContainText('2/5')
  await expect(summary).toContainText('Меньше телефонов')
  await expect(page.locator('.checkin-card')).toContainText('Ужин вместе')
  await waitForSaved(page, 'Ужин вместе')
  await page.reload()
  await openFamily(page, 'Отношения')
  await expect(page.getByLabel('Что порадовало')).toHaveValue('Ужин вместе')
  await expect(page.locator('.pulse-summary')).toContainText('5/5')
})

test('в быту можно добавить дело и покупку, а повторяющееся дело создаёт следующее', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Быт')

  await page.getByLabel('Название дела').fill('Вынести мусор')
  await page.getByLabel('Кому назначено дело').fill('Аня')
  await page.getByLabel('Срок дела').fill('2026-11-09')
  await page.getByLabel('Повторение дела').selectOption('WEEKLY')
  await page.getByRole('button', { name: 'Добавить дело' }).click()

  const row = page.locator('.record-row').filter({ hasText: 'Вынести мусор' })
  await expect(row).toContainText('Аня')
  await row.getByRole('button', { name: 'Готово' }).click()
  await page.getByRole('radiogroup', { name: 'Фильтр дел' }).getByRole('radio', { name: 'Все', exact: true }).click()
  await expect(page.locator('.record-row').filter({ hasText: 'Вынести мусор' })).toHaveCount(2)
  await expect(page.locator('.record-row').filter({ hasText: 'Вынести мусор' }).filter({ hasText: 'Сделано' })).toHaveCount(1)
  await expect(page.locator('.rotation-item').filter({ hasText: 'Аня' })).toContainText('1')

  await page.getByLabel('Что купить').fill('Молоко')
  await page.getByLabel('Что купить').press('Enter')
  await expect(page.locator('.shopping-item').filter({ hasText: 'Молоко' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Купить: Молоко' }).check()
  await expect(page.getByRole('checkbox', { name: 'Вернуть в покупки: Молоко' })).toBeChecked()
})

test('событие семьи с напоминанием показывается в событиях и на дашборде', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'События')

  await page.getByLabel('Название события').fill('Семейный ужин')
  await page.getByLabel('Время события').fill('19:30')
  await page.getByLabel('Участники события').fill('Таня, Андрей')
  await page.getByLabel('Напоминание о событии').selectOption('SAME_DAY')
  await page.getByRole('button', { name: 'Добавить событие' }).click()

  await expect(page.locator('.reminder-row').filter({ hasText: 'Семейный ужин' })).toBeVisible()
  await expect(page.locator('.record-row').filter({ hasText: 'Таня, Андрей' })).toContainText('Семейный ужин')

  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page.getByRole('region', { name: 'Напоминания' })).toContainText('Событие «Семейный ужин»')
  const familyDetails = await expandWidget(page, 'family')
  await expect(familyDetails).toContainText('Семейный ужин')
})

test('быстрое действие семьи на дашборде оплачивает ближайший платёж', async ({ page }) => {
  await openApp(page)
  await openFamily(page, 'Бюджет')
  await page.getByLabel('Тип записи', { exact: true }).selectOption('PAYMENT')
  await page.getByLabel('Название записи бюджета').fill('Интернет')
  await page.getByLabel('Сумма платежа').fill('700')
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  await page.getByRole('button', { name: 'Назад' }).click()

  const family = await expandWidget(page, 'family')
  await expect(family).toContainText('Интернет')
  await family.getByRole('button', { name: 'Оплатить' }).click()
  await expect(family).not.toContainText('Ближайший платёж')
})
