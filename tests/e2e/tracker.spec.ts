import { expect, test, type Page } from '@playwright/test'
import { SAMPLE, berlinDate } from './helpers'
import { mockBackend, mockLogin } from './mockBackend'

const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const box = (page: Page, name: string) => page.getByRole('checkbox', { name })

test('только работа и настоящие дедлайны учёбы, по датам', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await expect(section(page, 'Срок прошёл').getByRole('checkbox', { name: 'Login-Fehler beheben' })).toBeVisible()
  await expect(section(page, 'Сегодня').getByRole('checkbox', { name: 'Release Notes abgeben' })).toBeVisible()
  await expect(section(page, 'Ближайшие 7 дней').getByRole('checkbox', { name: 'Übungsblatt 9 abgeben' })).toBeVisible()
  await expect(section(page, 'Дальше').getByRole('checkbox', { name: /^Klausur/ })).toBeVisible()
  for (const hidden of ['Vorlesung 11 ansehen', 'Kapitel 4 wiederholen', 'Miete prüfen', 'Zahnarzt', 'Paket abholen']) await expect(page.getByText(hidden)).toHaveCount(0)

  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(page.getByRole('region')).toHaveCount(4)
  await expect(box(page, 'Übungsblatt 9 abgeben')).toHaveCount(0)
  await page.goto('/money')
  await expect(page.getByRole('heading', { name: 'Дедлайны', level: 1 })).toBeVisible()
})

test('«+» → дедлайн учёбы; отметка и «Вернуть»', async ({ page }) => {
  const rows = await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Учёба' }).click()
  await page.getByRole('button', { name: 'Добавить', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Новый дедлайн' })
  await sheet.getByLabel('Что сделать').fill('Anmeldung zur Prüfung')
  await sheet.getByRole('button', { name: 'Завтра' }).click()
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(sheet).toBeHidden()
  await expect(section(page, 'Ближайшие 7 дней').getByRole('checkbox', { name: 'Anmeldung zur Prüfung' })).toBeVisible()
  expect(rows.at(-1)).toMatchObject({ sphere: 'study', due_date: berlinDate(1), is_fixed: true })

  await box(page, 'Anmeldung zur Prüfung').click()
  await expect(box(page, 'Anmeldung zur Prüfung')).toHaveCount(0) // «Сделано за неделю» is folded
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect(box(page, 'Anmeldung zur Prüfung')).toHaveAttribute('aria-checked', 'false')
  expect(rows.at(-1)).toMatchObject({ status: 'открыто', done_at: null })
})

test('карточка: срок и статус; снова открытая показывает сохранённое', async ({ page }) => {
  const rows = await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await page.getByText('Login-Fehler beheben').click()
  await page.getByRole('button', { name: 'Сегодня' }).click()
  await page.getByRole('button', { name: 'Im Review' }).click()
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(section(page, 'Сегодня').getByRole('checkbox', { name: 'Login-Fehler beheben' })).toBeVisible()
  expect(rows[1]).toMatchObject({ due_date: berlinDate(0), status: 'Im Review', done_at: null, type: 'Bug' })
  await page.getByText('Login-Fehler beheben').click()
  await expect(page.getByRole('button', { name: 'Im Review', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('скрытое из учёбы можно вернуть, а лишнее — скрыть', async ({ page }) => {
  const rows = await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await page.getByRole('link', { name: 'Настройки' }).click()
  await page.getByRole('link', { name: /Скрыто из учёбы/ }).click()
  await page.getByRole('button', { name: 'Вернуть: Vorlesung 11 ansehen' }).click()
  await expect(page.getByText('Теперь в списке')).toBeVisible()
  await expect(page.getByText('Vorlesung 11 ansehen')).toHaveCount(0)
  await page.goto('/')
  await expect(box(page, 'Vorlesung 11 ansehen')).toBeVisible()

  await page.getByText('Übungsblatt 9 abgeben').click()
  await page.getByRole('switch', { name: 'Показывать в дедлайнах' }).click()
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(page.getByRole('heading', { name: 'Дедлайны', level: 1 })).toBeVisible()
  await expect(box(page, 'Übungsblatt 9 abgeben')).toHaveCount(0)
  expect(rows[6]).toMatchObject({ is_fixed: false, due_date: berlinDate(3) })
})

test('шаги одной задачи — один дедлайн: закрывается и переносится целиком', async ({ page }) => {
  const step = (title: string) => ({ sphere: 'study', title, area: 'BSPrak', type: 'Задача', status: 'открыто', due_date: berlinDate(13), data_status: 'confirmed' })
  const rows = await mockBackend(page, [step('A4: Aufgabe lesen'), step('A4: Handler schreiben'), step('A4: Tests + submission')])
  await mockLogin(page)
  const all = section(page, 'Дальше').getByRole('checkbox')
  await expect(all).toHaveCount(1)
  await box(page, 'BSPrak A4 Abgabe').click()
  await expect(all).toHaveCount(0)
  await expect.poll(() => rows.map((r) => r.status)).toEqual(['готово', 'готово', 'готово'])
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect(all).toHaveCount(1)
  await expect.poll(() => rows.map((r) => r.status)).toEqual(['открыто', 'открыто', 'открыто'])

  await page.getByText('BSPrak A4 Abgabe').click()
  await expect(page.getByText(/ещё 2 пункта плана/)).toBeVisible()
  await page.getByRole('button', { name: 'Завтра' }).click()
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(section(page, 'Ближайшие 7 дней').getByRole('checkbox')).toHaveCount(1)
  await expect(all).toHaveCount(0)
  expect(rows.map((r) => r.due_date)).toEqual([berlinDate(1), berlinDate(1), berlinDate(1)])
  expect(rows[2]!.title).toBe('A4: Tests + submission') // the short name is only shown

  // an own name stays, the steps do not come back
  await page.getByText('BSPrak A4 Abgabe').click()
  await page.getByLabel('Что сделать').fill('Kernel A4')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(box(page, 'Kernel A4')).toBeVisible()
  await expect(section(page, 'Ближайшие 7 дней').getByRole('checkbox')).toHaveCount(1)
})

const titles = (page: Page, name: string) => section(page, name).getByRole('checkbox').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))

test('работа по статусам: сначала скорые дедлайны, в ревью — кто дольше ждёт; статус меняется из списка', async ({ page }) => {
  const rows = await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(section(page, 'Im Review')).toBeVisible()
  expect(await page.getByRole('region').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(['Скоро дедлайн', 'Im Review', 'Offen', 'Wartet auf Antwort'])
  expect(await titles(page, 'Скоро дедлайн')).toEqual(['Login-Fehler beheben', 'Release Notes abgeben'])
  expect(await titles(page, 'Im Review')).toEqual(['PR Secret-Logging', 'PR Marktplatz-Filter'])
  await expect(section(page, 'Im Review').getByText('в ревью 9 дней')).toBeVisible()

  // Offen → Im Review: the freshest goes last
  await page.getByRole('button', { name: 'Статус: Offen. Startseite überarbeiten' }).click()
  await page.getByRole('dialog', { name: 'Статус' }).getByRole('button', { name: 'Im Review' }).click()
  await expect(section(page, 'Offen')).toHaveCount(0)
  await expect.poll(() => titles(page, 'Im Review')).toEqual(['PR Secret-Logging', 'PR Marktplatz-Filter', 'Startseite überarbeiten'])
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect(section(page, 'Offen').getByRole('checkbox', { name: 'Startseite überarbeiten' })).toBeVisible()

  // a slip and «Вернуть»: the task keeps its place in the queue
  const since = rows.find((r) => r.title === 'PR Secret-Logging')!.status_since
  await box(page, 'PR Secret-Logging').click()
  await expect(page.getByText('Готово', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect.poll(() => titles(page, 'Im Review')).toEqual(['PR Secret-Logging', 'PR Marktplatz-Filter'])
  await expect.poll(() => rows.find((r) => r.title === 'PR Secret-Logging')).toMatchObject({ status: 'Im Review', status_since: since })
})

test('база без status_since: список работает, порядок в ревью — по последней правке', async ({ page }) => {
  const old = SAMPLE().map((r) => ({ ...r, status_since: undefined, updated_at: r.title === 'PR Marktplatz-Filter' ? '2026-11-20T10:00:00Z' : '2026-12-01T10:00:00Z' }))
  await mockBackend(page, old, { statusSince: false })
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(section(page, 'Im Review')).toBeVisible()
  expect(await titles(page, 'Im Review')).toEqual(['PR Marktplatz-Filter', 'PR Secret-Logging'])
  await expect(page.getByText(/^в ревью/)).toHaveCount(0)
})

test('экзамен: «Сдала?» через пару дней, запасной термин — только если не сдала', async ({ page }) => {
  const exam = (o: number) => ({ sphere: 'study', area: 'GLET', type: 'Тест', status: 'открыто', due_date: berlinDate(o) })
  const rows = await mockBackend(page, [
    { ...exam(-2), id: '20000000-0000-4000-8000-000000000001', title: 'GLET Test' },
    { ...exam(20), title: 'GLET Test (запасной)', backup_for: '20000000-0000-4000-8000-000000000001', is_fixed: false },
  ])
  await mockLogin(page)
  await expect(page.getByRole('heading', { name: 'GLET Test — сдала?' })).toBeVisible()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await page.getByRole('button', { name: 'Сдала', exact: true }).click()
  await expect(page.getByRole('heading', { name: /сдала/ })).toHaveCount(0)
  await expect.poll(() => rows.map((r) => [r.passed, r.status])).toEqual([[true, 'готово'], [null, 'снято']])
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await page.getByRole('button', { name: 'Не сдала' }).click()
  await expect(section(page, 'Дальше').getByRole('checkbox', { name: 'GLET Test (запасной)' })).toBeVisible()
  await expect.poll(() => rows.map((r) => [r.passed, r.is_fixed])).toEqual([[false, null], [null, true]])
})

test('снять задачу и вернуть её', async ({ page }) => {
  const rows = await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await page.getByText('Login-Fehler beheben').click()
  await page.getByRole('button', { name: /^Снять/ }).click()
  await expect(page.getByText('Снято')).toBeVisible()
  await expect(box(page, 'Login-Fehler beheben')).toHaveCount(0)
  expect(rows[1]).toMatchObject({ status: 'Verworfen', done_at: null })
  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect(box(page, 'Login-Fehler beheben')).toBeVisible()
  expect(rows[1]).toMatchObject({ status: 'Offen' })
})

test('отказ сервера не молчит: отметка возвращается, тост говорит почему', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  await mockLogin(page)
  await expect(box(page, 'Release Notes abgeben')).toBeVisible()
  await page.route('**/rest/v1/items*', (route) =>
    route.request().method() === 'PATCH' ? route.fulfill({ status: 400, json: { code: '23514', message: 'check violation', details: null, hint: null } }) : route.fallback(),
  )
  await box(page, 'Release Notes abgeben').click()
  await expect(page.getByText('Не сохранилось: сервер не принял изменение. На экране — то, что на сервере')).toBeVisible()
  await expect(box(page, 'Release Notes abgeben')).toHaveAttribute('aria-checked', 'false')
})

test('напоминания: включить, пробное, выключить', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  const calls: string[] = []
  await page.route('**/rest/v1/rpc/*', (route) => {
    calls.push(`${new URL(route.request().url()).pathname.split('/').at(-1)} ${JSON.stringify(route.request().postDataJSON() ?? {})}`)
    return route.fulfill({ status: 204 })
  })
  // the dev server has neither /api/push nor a service worker; the browser's push service is out of reach here
  await page.route('**/api/push', (route) => route.fulfill({ json: { publicKey: 'AQID' } }))
  await page.addInitScript(() => {
    let sub: object | null = null
    const pushManager = {
      getSubscription: async () => sub,
      subscribe: async () =>
        (sub = {
          endpoint: 'https://push.example/1',
          options: { applicationServerKey: new Uint8Array([1, 2, 3]).buffer },
          toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
          unsubscribe: async () => ((sub = null), true),
        }),
    }
    const reg = { pushManager }
    Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, ready: Promise.resolve(reg), register: async () => reg, addEventListener() {} } })
    Object.defineProperty(window, 'Notification', { value: { permission: 'default', requestPermission: async () => 'granted' } })
    if (!('PushManager' in window)) Object.defineProperty(window, 'PushManager', { value: class {} })
  })
  await mockLogin(page)
  await page.getByRole('link', { name: 'Настройки' }).click()
  const toggle = page.getByRole('switch', { name: 'Напоминания о дедлайнах' })
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Прислать пробное' }).click()
  await expect(page.getByText('Отправлено — придёт через несколько секунд')).toBeVisible()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  expect(calls).toEqual([
    'save_push_subscription {"endpoint":"https://push.example/1","p256dh":"p","auth":"a"}',
    'send_test_reminder {}',
    'delete_push_subscription {"endpoint":"https://push.example/1"}',
  ])
})
