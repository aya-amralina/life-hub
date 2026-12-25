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
  await expect(section(page, 'Без срока').getByRole('checkbox')).toHaveCount(2)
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
  await expect(page.getByRole('button', { name: 'Im Review' })).toHaveAttribute('aria-pressed', 'true')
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
  expect(rows[4]).toMatchObject({ is_fixed: false, due_date: berlinDate(3) })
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
