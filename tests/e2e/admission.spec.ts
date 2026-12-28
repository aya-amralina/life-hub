import { expect, test } from '@playwright/test'
import { mockAdmission } from './admissionMock'
import { SAMPLE } from './helpers'
import { mockBackend, mockLogin } from './mockBackend'

test('допуск: сколько ещё сдать и сколько можно пропустить; отметки пересчитывают', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  const tables = await mockAdmission(page)
  await mockLogin(page)
  await page.getByRole('link', { name: 'Допуск к экзаменам' }).click()
  const analysis = page.getByRole('region', { name: 'Analysis II' })
  // 60 P in all, 30 needed, 9,5 so far: 20,5 more = three sheets of the four ahead
  await expect(analysis).toContainText('50 % aller Punkte')
  await expect(analysis).toContainText('из 30 P')
  await expect(analysis).toContainText('Не хватает 20,5 P. Сдать ещё минимум 3, можно пропустить 1.')
  await expect(analysis).toContainText('Пропущены: Blatt 2')
  await expect(analysis).toContainText('Сдать ещё минимум 1, можно пропустить 1.')
  await expect(page.getByRole('region', { name: 'GLET' })).toContainText('Уточнить: порог')

  await analysis.getByRole('button', { name: /^Все сдачи/ }).first().click()
  await analysis.getByRole('button', { name: /^Blatt 3/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Сдача' })
  await sheet.getByRole('button', { name: 'Пропустила' }).click()
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(analysis).toContainText('Сдать ещё минимум 3, пропускать нельзя.')
  expect(tables.course_submissions![2]).toMatchObject({ status: 'missed', points: null })

  await analysis.getByRole('button', { name: /^Blatt 4/ }).click()
  await sheet.getByRole('button', { name: 'Сдала' }).click()
  await sheet.getByLabel('Баллы').fill('10')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(analysis).toContainText('Не хватает 10,5 P. Сдать ещё минимум 2, пропускать нельзя.')

  await analysis.getByRole('button', { name: 'Добавить сдачу' }).click()
  const added = page.getByRole('dialog', { name: 'Новая сдача' })
  await added.getByLabel('Название').fill('Blatt 7')
  await added.getByLabel('Максимум').fill('10')
  await added.getByRole('button', { name: 'Сохранить' }).click()
  await expect(analysis).toContainText('из 35 P')
  await expect.poll(() => tables.course_submissions!.at(-1)).toMatchObject({ criterion_id: 'c1', title: 'Blatt 7', sort_order: 7 })
  expect(tables.course_submissions!.at(-1)).not.toHaveProperty('user_id')
})

test('порог, которого не было, вписывается на странице', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  await mockAdmission(page)
  await mockLogin(page)
  await page.goto('/admission')
  const glet = page.getByRole('region', { name: 'GLET' })
  await glet.getByRole('button', { name: /^Критерий:/ }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Порог, баллы').fill('5')
  await sheet.getByLabel('Уточнить').fill('')
  await sheet.getByRole('button', { name: 'Сохранить' }).click()
  await expect(glet).toContainText('Порог набран.')
  await expect(glet).not.toContainText('Уточнить')
})

test('без таблиц в базе страница говорит, что критериев пока нет', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  await page.route(/\/rest\/v1\/course_/, (route) => route.fulfill({ status: 404, json: { code: 'PGRST205', message: 'Could not find the table', details: null, hint: null } }))
  await mockLogin(page)
  await page.goto('/admission')
  await expect(page.getByText('Критериев пока нет')).toBeVisible()
})
