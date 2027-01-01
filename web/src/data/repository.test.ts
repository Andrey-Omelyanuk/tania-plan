import { describe, expect, test } from 'vitest'
import { isActive, localDate, makeTask, minuteOfDay, newBlogPost, scheduleTask, type ScheduleRule } from '../domain'
import { PlannerRepository } from './repository'
import { InvalidDataError } from './serialization'
import { MemoryStorage } from './storage'
import { PlannerStore } from './store'

const date = localDate(2026, 11, 9)
const at = (hour: number, minute: number) => Date.UTC(2026, 10, 9, hour, minute)

function repository(storage = new MemoryStorage(), clock: () => number = () => at(9, 0)) {
  let n = 0
  return new PlannerRepository(new PlannerStore(storage), clock, 'UTC', () => `id-${++n}`)
}

// A saved file with every field written out, including explicit nulls.
const savedFile = JSON.stringify({
  tasks: [
    {
      id: 'a1',
      parentId: null,
      title: 'Пробежка',
      importance: 'IMPORTANT',
      horizon: 'DAY',
      dueDate: '2026-11-09',
      scheduledDate: '2026-11-09',
      startMinute: 480,
      durationMinutes: 45,
      completed: true,
      notDone: false,
      rolledOver: false,
      createdAtMillis: 1,
    },
  ],
  sessions: [{ id: 's1', taskId: 'a1', startedAtMillis: 1_800_000_000_000, endedAtMillis: 1_800_002_700_000 }],
  entries: [{ id: 'e1', taskId: 'a1', minutes: 45, date: '2026-11-09', source: 'TRACKING' }],
  templates: [],
  settings: { wakeMinute: 360, sleepMinute: 1320, progressMode: 'BY_TIME', themeMode: 'DARK' },
  dayOverrides: [{ date: '2026-11-10', wakeMinute: 540, sleepMinute: null }],
})

describe('PlannerRepository', () => {
  test('если трекинг идёт, отметка «выполнено» останавливает его и засчитывает время', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(
      scheduleTask(makeTask({ id: 't', title: 'Задача', importance: 'IMPORTANT' }), date, minuteOfDay(9, 0), 60),
    )
    repo.startTracking('t')

    now = at(9, 10)
    const outcome = repo.completeTask('t', null)

    expect(outcome.type).toBe('Completed')
    expect(repo.data.sessions.some(isActive)).toBe(false)
    expect(repo.data.entries).toHaveLength(1)
    expect(repo.data.entries[0]!.minutes).toBe(10)
    expect(repo.data.tasks[0]!.completed).toBe(true)
    // An already scheduled task keeps its planned slot.
    expect(repo.data.tasks[0]).toMatchObject({ startMinute: 540, durationMinutes: 60 })
  })

  test('выполнение задачи с идущим трекингом ставит её в расписание на фактический интервал', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(makeTask({ id: 't', title: 'Уборка', dueDate: date, createdAtMillis: 1 }))
    repo.startTracking('t')

    now = at(9, 12)
    const outcome = repo.completeTask('t', null)

    expect(outcome.type).toBe('Completed')
    expect(repo.data.sessions.some(isActive)).toBe(false)
    expect(repo.data.entries).toHaveLength(1)
    expect(repo.data.entries[0]).toMatchObject({ minutes: 12, source: 'TRACKING' })
    expect(repo.data.tasks[0]).toMatchObject({
      completed: true,
      scheduledDate: date,
      startMinute: minuteOfDay(9, 0),
      durationMinutes: 12,
    })
  })

  test('отмена выполнения возвращает задачу в работу и убирает время, созданное при выполнении', () => {
    const repo = repository()
    repo.addTask(scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60))
    repo.completeTask('t', null)

    const entryId = repo.data.entries[0]!.id
    expect(repo.data.tasks[0]).toMatchObject({ completed: true, completionEntryId: entryId })

    repo.reopenTask('t')

    expect(repo.data.tasks[0]).toMatchObject({
      completed: false,
      notDone: false,
      completionEntryId: null,
      startMinute: minuteOfDay(9, 0),
      durationMinutes: 60,
    })
    expect(repo.data.entries).toEqual([])
  })

  test('отмена выполнения оставляет время, записанное трекингом', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60))
    repo.startTracking('t')
    now = at(9, 10)
    repo.completeTask('t', null)
    const tracked = repo.data.entries[0]!
    expect(tracked.source).toBe('TRACKING')

    repo.reopenTask('t')

    expect(repo.data.tasks[0]).toMatchObject({ completed: false, completionEntryId: null })
    expect(repo.data.entries).toEqual([tracked])
  })

  test('даже короткий трекинг при выполнении даёт хотя бы одну минуту и слот в расписании', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(makeTask({ id: 't', title: 'Уборка', dueDate: date, createdAtMillis: 1 }))
    repo.startTracking('t')

    now = at(9, 0) + 20_000
    repo.completeTask('t', null)

    expect(repo.data.entries[0]!.minutes).toBe(1)
    expect(repo.data.tasks[0]).toMatchObject({ startMinute: 540, durationMinutes: 1 })
  })

  test('каждое изменение сразу сохраняется в хранилище', async () => {
    const storage = new MemoryStorage()
    const repo = repository(storage)
    repo.addTask(makeTask({ id: 't', title: 'Задача' }))
    await repo.flush()

    const relaunched = repository(storage)
    await relaunched.load()

    expect(relaunched.data.tasks.map((t) => t.title)).toEqual(['Задача'])
  })

  test('файл с данными загружается со всеми задачами, трекингом и настройками', () => {
    const repo = repository()

    repo.importText(savedFile)

    expect(repo.data.tasks[0]).toMatchObject({ id: 'a1', title: 'Пробежка', importance: 'IMPORTANT', completed: true })
    expect(repo.data.sessions[0]).toMatchObject({ id: 's1', endedAtMillis: 1_800_002_700_000 })
    expect(repo.data.entries[0]).toMatchObject({ minutes: 45, date: '2026-11-09' })
    // The file predates the day view setting, so it gets the default.
    expect(repo.data.settings).toEqual({
      wakeMinute: 360,
      sleepMinute: 1320,
      progressMode: 'BY_TIME',
      themeMode: 'DARK',
      dayView: 'VERTICAL',
    })
    expect(repo.data.dayOverrides).toEqual([{ date: '2026-11-10', wakeMinute: 540, sleepMinute: null }])
    expect(repo.data.schedules).toEqual([])
    expect(repo.data.diaryEntries).toEqual([])
    expect(repo.data.dayMoods).toEqual([])
  })

  test('выгруженный файл загружается обратно без потерь', () => {
    const source = repository()
    source.importText(savedFile)
    source.addTask(makeTask({ id: 'b', title: 'Ещё одна', parentId: 'a1', createdAtMillis: 2 }))

    const target = repository()
    target.importText(source.exportText())

    expect(target.data).toEqual(source.data)
  })

  test('чужой файл не загружается и данные не меняются', () => {
    const repo = repository()
    repo.addTask(makeTask({ id: 't', title: 'Задача' }))

    expect(() => repo.importText('<html>не то</html>')).toThrow(InvalidDataError)
    expect(repo.data.tasks.map((t) => t.id)).toEqual(['t'])
  })

  test('выбранные задачи переносятся на другую дату', () => {
    const repo = repository()
    repo.addTask(makeTask({ id: 'a', title: 'Первая', dueDate: date }))
    repo.addTask(scheduleTask(makeTask({ id: 'b', title: 'Вторая', dueDate: date }), date, minuteOfDay(9, 0), 30))
    repo.addTask(makeTask({ id: 'c', title: 'Третья', dueDate: date }))

    repo.moveTasksToDate(['a', 'b'], localDate(2026, 11, 10))

    expect(repo.data.tasks.find((t) => t.id === 'a')).toMatchObject({ dueDate: '2026-11-10', scheduledDate: null })
    expect(repo.data.tasks.find((t) => t.id === 'b')).toMatchObject({ dueDate: '2026-11-10', scheduledDate: '2026-11-10' })
    expect(repo.data.tasks.find((t) => t.id === 'c')!.dueDate).toBe(date)
  })

  test('объединение создаёт родителя и делает выбранные задачи подзадачами', () => {
    const repo = repository()
    repo.addTask(makeTask({ id: 'a', title: 'Первая', dueDate: date }))
    repo.addTask(makeTask({ id: 'b', title: 'Вторая', dueDate: date }))

    const parentId = repo.mergeTasks(['a', 'b'])

    const parent = repo.data.tasks.find((t) => t.id === parentId)!
    expect(parent.title).toBe('')
    expect(repo.data.tasks.filter((t) => t.parentId === parentId).map((t) => t.id)).toEqual(['a', 'b'])
  })

  test('отметка подзадачи ставится и снимается', () => {
    const repo = repository()
    repo.addTask(makeTask({ id: 't', title: 'Душ' }))

    repo.setTaskCompleted('t', true)
    expect(repo.data.tasks[0]!.completed).toBe(true)
    repo.setTaskCompleted('t', false)
    expect(repo.data.tasks[0]!.completed).toBe(false)
  })

  test('время трекинга фиксируется после остановки и суммируется при повторном запуске', () => {
    let now = at(9, 0)
    const repo = repository(new MemoryStorage(), () => now)
    repo.addTask(scheduleTask(makeTask({ id: 't', title: 'Задача' }), date, minuteOfDay(9, 0), 60))

    repo.startTracking('t')
    now = at(9, 10)
    repo.stopTracking(repo.data.sessions[0]!.id)

    now = at(9, 15)
    repo.startTracking('t')
    now = at(9, 20)
    const second = repo.data.sessions.find(isActive)!
    repo.stopTracking(second.id)

    expect(repo.data.entries.filter((entry) => entry.taskId === 't').map((entry) => entry.minutes)).toEqual([10, 5])
    expect(repo.data.entries.reduce((sum, entry) => sum + entry.minutes, 0)).toBe(15)
  })

  test('дневник сохраняет запись и убирает пустую', () => {
    const repo = repository()
    repo.setDiaryEntry(date, { expenditure: 500, intake: 2000, comment: 'Хороший день' })
    expect(repo.data.diaryEntries).toEqual([{ date, expenditure: 500, intake: 2000, comment: 'Хороший день' }])

    repo.setDiaryEntry(date, { expenditure: null, intake: null, comment: '   ' })
    expect(repo.data.diaryEntries).toEqual([])
  })

  test('тренировка сохраняется и удаляется', () => {
    const repo = repository()
    const workout = {
      id: 'w',
      title: 'Тренировка 1',
      dayOfWeek: 3,
      exercises: [
        {
          id: 'e',
          name: 'Присед',
          kind: 'STRENGTH' as const,
          sets: 4,
          reference: 'Спина ровно',
          weights: [['20']],
          reps: [['8']],
          marks: [],
        },
      ],
      weekCount: 1,
    }
    repo.saveWorkout(workout)
    expect(repo.data.workouts).toHaveLength(1)
    expect(repo.data.workouts[0]).toMatchObject({
      ...workout,
      startDate: date,
      startDateVersion: 2,
    })

    repo.saveWorkout({ ...workout, title: 'Ноги' })
    expect(repo.data.workouts.map((item) => item.title)).toEqual(['Ноги'])

    repo.deleteWorkout('w')
    expect(repo.data.workouts).toEqual([])
  })

  test('дата старта тренировки привязывается к неделе заполнения, а не к дню недели', () => {
    const friday = () => Date.UTC(2027, 0, 1, 9, 0)
    const repo = repository(new MemoryStorage(), friday)
    const thursdayWorkout = {
      id: 'thu',
      title: 'Четверг',
      dayOfWeek: 4,
      exercises: [
        {
          id: 'e',
          name: 'Бег',
          kind: 'STRENGTH' as const,
          sets: 1,
          reference: '',
          weights: [['20']],
          reps: [['8']],
          marks: [],
        },
      ],
      weekCount: 2,
      startDate: '2026-12-21',
      startDateVerified: true,
    }
    repo.saveWorkout(thursdayWorkout)

    expect(repo.data.workouts[0]).toMatchObject({
      startDate: '2026-12-28',
      startDateVersion: 2,
    })
  })

  test('настроение дня сохраняется и снимается', () => {
    const repo = repository()
    repo.setDayMood(date, 'JOY')
    expect(repo.data.dayMoods).toEqual([{ date, mood: 'JOY' }])
    repo.setDayMood(date, 'LOVE')
    expect(repo.data.dayMoods).toEqual([{ date, mood: 'LOVE' }])
    repo.setDayMood(date, null)
    expect(repo.data.dayMoods).toEqual([])
  })

  test('расписание создаёт задачу на сегодня и не дублирует её', () => {
    const repo = repository()
    const schedule: ScheduleRule = {
      id: 's',
      title: 'Зарядка',
      importance: 'NORMAL',
      startMinute: null,
      durationMinutes: 0,
      frequency: 'DAILY',
      interval: 1,
      weekdays: [],
      dayOfMonth: null,
      anchorDate: date,
      enabled: true,
      generatedDates: [],
      createdAtMillis: 1,
    }
    repo.addSchedule(schedule)

    expect(repo.generateSchedules(date)).toBe(1)
    expect(repo.generateSchedules(date)).toBe(0)
    expect(repo.data.tasks.map((t) => t.title)).toEqual(['Зарядка'])
    expect(repo.data.schedules[0]!.generatedDates).toEqual([date])
  })

  test('старые статусы «Черновик» и «Редактура» при импорте становятся «Монтажом»', () => {
    const repo = repository()
    repo.importText(
      JSON.stringify({
        blogPosts: [
          { id: 'draft', title: 'Старый черновик', status: 'DRAFT', tags: [], wordCount: 0, views: 0, readRate: 0 },
          { id: 'editing', title: 'Старая редактура', status: 'EDITING', tags: [], wordCount: 0, views: 0, readRate: 0 },
          { id: 'idea', title: 'Идея', status: 'IDEA', tags: [], wordCount: 0, views: 0, readRate: 0 },
        ],
      }),
    )

    expect(repo.data.blogPosts.map((post) => [post.id, post.status, post.checklist])).toEqual([
      ['draft', 'MONTAGE', []],
      ['editing', 'MONTAGE', []],
      ['idea', 'IDEA', []],
    ])
  })

  test('отмеченный пункт чек-листа блога попадает в день, а снятый — исчезает из дня', () => {
    const repo = repository()
    repo.saveBlogPost(newBlogPost('post', { title: 'Пост', status: 'MONTAGE' }))
    repo.addBlogChecklistItem('post', 'Собрать обложку')
    const item = repo.data.blogPosts[0]!.checklist[0]!

    repo.toggleBlogChecklistItem('post', item.id)

    const checked = repo.data.blogPosts[0]!.checklist[0]!
    expect(checked).toMatchObject({ title: 'Собрать обложку', done: true })
    expect(checked.taskId).toBeTruthy()
    expect(repo.data.tasks).toHaveLength(1)
    expect(repo.data.tasks[0]).toMatchObject({
      id: checked.taskId,
      title: 'Собрать обложку',
      horizon: 'DAY',
      dueDate: date,
      completed: true,
    })

    repo.toggleBlogChecklistItem('post', item.id)

    expect(repo.data.blogPosts[0]!.checklist[0]).toEqual({
      id: item.id,
      title: 'Собрать обложку',
      done: false,
    })
    expect(repo.data.tasks).toHaveLength(0)
  })

  test('блог, бюджет и семейные записи сохраняются и загружаются из файла', () => {
    const source = repository()
    source.saveBlogPost({
      id: 'post',
      title: 'Пост',
      status: 'MONTAGE',
      tags: ['тест'],
      deadline: date,
      publishedAt: null,
      wordCount: 500,
      url: 'https://example.com',
      views: 10,
      readRate: 50,
      checklist: [{ id: 'check', title: 'Обложка', done: false }],
    })
    source.saveBlogGoal({ id: 'goal-week', period: 'WEEK', target: 2 })
    source.saveBlogGoal({ id: 'goal-month', period: 'MONTH', target: 8 })
    source.saveBudgetItem({
      id: 'budget',
      category: 'GROCERIES',
      title: 'Продукты',
      planned: 1000,
      actual: 400,
      date,
      type: 'EXPENSE',
      budgetPeriod: 'WEEK',
    })
    source.saveHealthEvent({
      id: 'health',
      subject: 'Кот',
      type: 'VACCINATION',
      dueDate: date,
      recurrence: 'YEARLY',
      status: 'PLANNED',
      notes: '',
    })
    source.savePetVaccination({
      id: 'vet',
      pet: 'Барсик',
      vaccine: 'Комплексная',
      dueDate: date,
      doneDate: null,
      nextDue: null,
    })
    source.saveRelationshipCheckin({
      id: 'checkin',
      date,
      mood: 5,
      gratitude: 'Ужин',
      improvement: 'Меньше телефона',
      plan: 'Парк',
      rituals: ['Прогулка'],
    })
    source.saveChore({
      id: 'chore',
      title: 'Мусор',
      assignee: 'Аня',
      due: date,
      recurrence: 'WEEKLY',
      status: 'TODO',
    })
    source.saveShoppingItem({ id: 'shop', title: 'Молоко', done: false })
    source.saveFamilyEvent({
      id: 'event',
      title: 'Ужин',
      date,
      time: '19:00',
      participants: ['Таня'],
      reminder: 'SAME_DAY',
    })

    const target = repository()
    target.importText(source.exportText())

    expect(target.data).toEqual(source.data)
    expect(target.data.blogPosts).toHaveLength(1)
    expect(target.data.blogGoals).toHaveLength(2)
    expect(target.data.budgetItems).toHaveLength(1)
    expect(target.data.familyEvents[0]).toMatchObject({ title: 'Ужин', reminder: 'SAME_DAY' })
  })

  test('повторяющееся событие здоровья и повторяющееся дело создают следующую запись', () => {
    const repo = repository()
    repo.saveHealthEvent({
      id: 'health',
      subject: 'Кот',
      type: 'CHECKUP',
      dueDate: date,
      recurrence: 'MONTHLY',
      status: 'PLANNED',
      notes: '',
    })
    repo.completeHealthEvent('health')

    expect(repo.data.healthEvents.map((event) => event.status)).toEqual(['DONE', 'PLANNED'])
    expect(repo.data.healthEvents[1]!.dueDate).toBe('2026-12-09')

    repo.saveChore({
      id: 'chore',
      title: 'Мусор',
      assignee: 'Аня',
      due: date,
      recurrence: 'WEEKLY',
      status: 'TODO',
    })
    repo.saveChore({
      id: 'chore-2',
      title: 'Посуда',
      assignee: 'Боря',
      due: date,
      recurrence: 'WEEKLY',
      status: 'TODO',
    })
    repo.completeChore('chore')

    expect(repo.data.chores.filter((chore) => chore.title === 'Мусор')).toHaveLength(2)
    expect(repo.data.chores.find((chore) => chore.title === 'Мусор' && chore.status === 'TODO')?.assignee).toBe('Боря')
  })

  test('еженедельная задача создаётся для просматриваемой будущей недели', () => {
    const repo = repository()
    repo.addSchedule({
      id: 'weekly',
      title: 'Совещание',
      importance: 'NORMAL',
      startMinute: null,
      durationMinutes: 0,
      frequency: 'WEEKLY',
      interval: 1,
      weekdays: [1],
      dayOfMonth: null,
      anchorDate: date,
      enabled: true,
      generatedDates: [],
      createdAtMillis: 1,
    })

    expect(repo.generateSchedulesForRange(localDate(2026, 11, 16), localDate(2026, 11, 22), date)).toBe(1)
    expect(repo.generateSchedulesForRange(localDate(2026, 11, 16), localDate(2026, 11, 22), date)).toBe(0)
    expect(repo.data.tasks.map((t) => t.dueDate)).toEqual(['2026-11-16'])
  })
})
