/// <reference lib="dom" />
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { SAMPLE } from './helpers'
import { mockAdmission } from './admissionMock'
import { mockBackend, mockLogin } from './mockBackend'

// Accessibility audit of every screen with data, light and dark: axe (WCAG 2.1 AA incl. contrast) and tap zones ≥ 44px.
test.setTimeout(120_000)

const SCREENS: { name: string; go: (p: Page) => Promise<void> }[] = [
  { name: 'Дедлайны', go: async (p) => void (await p.goto('/')) },
  { name: 'Работа', go: async (p) => void (await p.goto('/?show=work')) },
  { name: 'Статус', go: async (p) => (await p.goto('/?show=work'), await p.getByRole('button', { name: /^Статус: Offen/ }).first().click()) },
  { name: '«+» · работа', go: async (p) => (await p.goto('/'), await p.getByRole('button', { name: 'Добавить', exact: true }).click()) },
  { name: '«+» · учёба', go: async (p) => (await p.goto('/?show=study'), await p.getByRole('button', { name: 'Добавить', exact: true }).click()) },
  { name: 'Карточка · работа', go: async (p) => (await p.goto('/'), await p.getByText('Release Notes abgeben').click()) },
  { name: 'Карточка · учёба', go: async (p) => (await p.goto('/'), await p.getByText('Übungsblatt 9 abgeben').click()) },
  { name: 'Допуск', go: async (p) => (await p.goto('/admission'), await p.getByRole('button', { name: /^Все сдачи/ }).first().click()) },
  { name: 'Допуск · сдача', go: async (p) => (await p.goto('/admission'), await p.getByRole('button', { name: /^Все сдачи/ }).first().click(), await p.getByRole('button', { name: /^Blatt 1/ }).click()) },
  { name: 'Допуск · критерий', go: async (p) => (await p.goto('/admission'), await p.getByRole('button', { name: /^Критерий:/ }).first().click()) },
  { name: 'Настройки', go: async (p) => void (await p.goto('/settings')) },
  { name: 'Скрыто из учёбы', go: async (p) => void (await p.goto('/settings/hidden')) },
]

async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=checkbox], [role=switch], [role=tab], [role=radio]'
    const out: string[] = []
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const style = getComputedStyle(el)
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      // the tap zone is the element or the label/button around it
      const zone = (el.closest('label, button') as HTMLElement | null) ?? el
      const z = zone.getBoundingClientRect()
      if (Math.max(r.height, z.height) < 43.5 || Math.max(r.width, z.width) < 43.5) {
        out.push(`${el.tagName.toLowerCase()} «${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}» ${Math.round(z.width)}×${Math.round(z.height)}`)
      }
    }
    return [...new Set(out)]
  })
}

test('доступность: контраст и роли (axe), зоны нажатия ≥ 44 px — светлая и тёмная', async ({ page }) => {
  await mockBackend(page, SAMPLE())
  await mockAdmission(page)
  const report: string[] = []
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await mockLogin(page)
    await expect(page.getByRole('heading', { name: 'Дедлайны', level: 1 })).toBeVisible()
    for (const s of SCREENS) {
      await s.go(page)
      await page.waitForTimeout(700)
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      for (const v of axe.violations) report.push(`[${scheme}] ${s.name}: ${v.id} — ${v.nodes.length}× ${v.nodes[0]?.target.join(' ')} ${v.nodes[0]?.any[0]?.message ?? ''}`.slice(0, 260))
      for (const t of await smallTargets(page)) report.push(`[${scheme}] ${s.name}: tap ${t}`)
    }
    await page.evaluate(() => localStorage.clear())
    await page.context().clearCookies()
  }
  console.log(report.join('\n') || 'no findings')
  expect(report).toEqual([])
})
