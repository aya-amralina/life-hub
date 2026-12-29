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

const QUEUE = (n = 4) => Array.from({ length: n }, (_, k) => ({ sphere: 'work', title: `Aufgabe ${k + 1}`, status: 'Offen', type: 'Aufgabe' }))
const row = (page: Page, title: string) => page.getByText(title, { exact: true })
const names = (...n: number[]) => n.map((k) => `Aufgabe ${k}`)

/** A finger on the screen: real touch events, so scrolling and its cancelling work as on a phone. */
async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  return {
    down: (x: number, y: number) => send('touchStart', x, y),
    async move(x: number, from: number, to: number, steps = 12) {
      for (let k = 1; k <= steps; k++) {
        await send('touchMove', x, from + ((to - from) * k) / steps)
        await page.waitForTimeout(16)
      }
    },
    up: () => send('touchEnd'),
  }
}
const middle = async (page: Page, title: string) => {
  const b = (await row(page, title).boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

test('своя очередь: удержать и перетащить пальцем; порядок остаётся после перезагрузки', async ({ page }) => {
  const rows = await mockBackend(page, QUEUE())
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(page.getByText(/^Удерживай задачу/)).toBeVisible()
  const [a, c] = [await middle(page, 'Aufgabe 1'), await middle(page, 'Aufgabe 3')]
  const touch = await finger(page)
  await touch.down(a.x, a.y)
  await page.waitForTimeout(450)
  await touch.move(a.x, a.y, c.y + 10)
  await touch.up()
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(2, 3, 1, 4))
  await expect(page.getByRole('heading', { name: 'Дедлайны', level: 1 })).toBeVisible() // the card did not open
  await expect(page.getByText(/^Удерживай задачу/)).toHaveCount(0)
  await expect.poll(() => rows.map((r) => (r.sort_order as number) < 0)).toEqual([true, true, true, false])
  expect(rows.map((r) => [r.due_date, r.status])).toEqual(Array(4).fill([null, 'Offen']))
  await page.reload()
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(2, 3, 1, 4))
  // taps still work
  await row(page, 'Aufgabe 3').click()
  await expect(page.getByLabel('Что сделать')).toHaveValue('Aufgabe 3')
})

test('своя очередь: без удержания палец листает; у края экрана список едет сам', async ({ page }) => {
  await mockBackend(page, QUEUE(25))
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(row(page, 'Aufgabe 5')).toBeVisible()
  const start = await middle(page, 'Aufgabe 5')
  const touch = await finger(page)
  await touch.down(start.x, start.y)
  await touch.move(start.x, start.y, start.y - 200)
  await touch.up()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  expect((await titles(page, 'Offen'))[4]).toBe('Aufgabe 5')
  await page.waitForTimeout(800) // a touch while the page still glides only stops it
  await page.evaluate(() => window.scrollTo(0, 0))

  const again = await middle(page, 'Aufgabe 1')
  const height = page.viewportSize()!.height
  await touch.down(again.x, again.y)
  await page.waitForTimeout(450)
  await touch.move(again.x, again.y, height - 10)
  await expect.poll(() => page.evaluate(() => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1), { timeout: 15_000 }).toBe(true)
  await touch.up()
  await expect.poll(async () => (await titles(page, 'Offen')).indexOf('Aufgabe 1')).toBeGreaterThan(20)
})

test('своя очередь: мышь, клавиатура, быстрые перестановки подряд', async ({ page }) => {
  const rows = await mockBackend(page, QUEUE())
  await mockLogin(page)
  await page.getByRole('tab', { name: 'Работа' }).click()
  await expect(row(page, 'Aufgabe 4')).toBeVisible()
  const drag = async (from: string, to: string, past: number) => {
    const [a, b] = [await middle(page, from), await middle(page, to)]
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(a.x, b.y + past, { steps: 8 })
    await page.mouse.up()
  }
  await drag('Aufgabe 4', 'Aufgabe 1', -10)
  await drag('Aufgabe 3', 'Aufgabe 1', -10)
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(4, 3, 1, 2))
  await expect(page.getByRole('heading', { name: 'Дедлайны', level: 1 })).toBeVisible()
  const order = () => [...rows].sort((x, y) => (x.sort_order as number) - (y.sort_order as number)).map((r) => r.title)
  await expect.poll(order).toEqual(names(4, 3, 1, 2))

  // held for long, the others make room for exactly one row
  const [top, last] = [await middle(page, 'Aufgabe 4'), await middle(page, 'Aufgabe 2')]
  await page.mouse.move(last.x, last.y)
  await page.mouse.down()
  await page.mouse.move(last.x, top.y, { steps: 8 })
  await page.waitForTimeout(700)
  expect((await middle(page, 'Aufgabe 4')).y).toBeCloseTo(top.y + (last.y - top.y) / 3, 0)
  await page.mouse.move(last.x, last.y, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(4, 3, 1, 2))

  await box(page, 'Aufgabe 1').focus()
  await page.keyboard.press('Alt+ArrowUp')
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(4, 1, 3, 2))
  await expect(box(page, 'Aufgabe 1')).toBeFocused()
  await page.keyboard.press('Alt+ArrowUp')
  await expect.poll(() => titles(page, 'Offen')).toEqual(names(1, 4, 3, 2))
  await expect.poll(order).toEqual(names(1, 4, 3, 2))
})

test('своя очередь: отказ сервера возвращает порядок; свайп и «Без срока» работают', async ({ page }) => {
  await mockBackend(page, [...QUEUE(3), { sphere: 'work', title: 'Warten', status: 'Geparkt', type: 'Aufgabe' }])
  await mockLogin(page)
  await page.getByRole('button', { name: /^Без срока/ }).click()
  await expect(row(page, 'Aufgabe 1')).toBeVisible()
  await page.route('**/rest/v1/items*', (route) =>
    route.request().method() === 'PATCH' ? route.fulfill({ status: 400, json: { code: '23514', message: 'check violation', details: null, hint: null } }) : route.fallback(),
  )
  await box(page, 'Aufgabe 2').focus()
  await page.keyboard.press('Alt+ArrowUp')
  await expect(page.getByText(/^Не сохранилось/)).toBeVisible()
  await expect.poll(() => titles(page, 'Без срока')).toEqual([...names(1, 2, 3), 'Warten'])
  await page.unroute('**/rest/v1/items*')
  await mockBackend(page, QUEUE(3))

  // a sideways move is still «Готово»
  const a = await middle(page, 'Aufgabe 1')
  await page.mouse.move(a.x - 60, a.y)
  await page.mouse.down()
  await page.mouse.move(a.x + 80, a.y, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByText('Готово', { exact: true })).toBeVisible()
  await expect.poll(() => titles(page, 'Без срока')).not.toContain('Aufgabe 1')
})
