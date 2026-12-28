import type { Page } from '@playwright/test'
import { berlinDate } from './helpers'

type Row = Record<string, unknown> & { id: string }

const criterion = (id: string, over: object): Row => ({
  id, kind: 'points', required: null, required_percent: null, total_points: null, carried_points: 0, item_pass_percent: null, rule: null, clarify: null, sort_order: 0, source_id: null, ...over,
})
const submission = (criterion_id: string, n: number, title: string, over: object): Row => ({
  id: `${criterion_id}-${n}`, criterion_id, title, due_date: null, due_time: null, status: 'open', points: null, max_points: 10, in_sum: false, mandatory: false, optional: false, sort_order: n, source_id: null, ...over,
})

/** Made-up courses: points by share, one of two tests, an unknown threshold. Call after `mockBackend` (a later route wins). */
export async function mockAdmission(page: Page) {
  const tables: Record<string, Row[]> = {
    course_criteria: [
      criterion('c1', { course: 'Analysis II', title: 'Übungsblätter', required_percent: 50, rule: '50 % aller Punkte', sort_order: 1 }),
      criterion('c2', { course: 'Analysis II', title: 'Zwischentest', kind: 'count', required: 1, item_pass_percent: 50, rule: '1 von 2 mit mindestens 50 %', sort_order: 2 }),
      criterion('c3', { course: 'GLET', title: 'Labor', clarify: 'порог', sort_order: 3 }),
    ],
    course_submissions: [
      submission('c1', 1, 'Blatt 1', { status: 'done', points: 9.5 }),
      submission('c1', 2, 'Blatt 2', { status: 'missed' }),
      submission('c1', 3, 'Blatt 3', { due_date: berlinDate(2) }),
      submission('c1', 4, 'Blatt 4', { due_date: berlinDate(9) }),
      submission('c1', 5, 'Blatt 5', { due_date: berlinDate(16) }),
      submission('c1', 6, 'Blatt 6', { due_date: berlinDate(23) }),
      submission('c2', 1, 'Test 1', { due_date: berlinDate(5) }),
      submission('c2', 2, 'Test 2', { due_date: berlinDate(30) }),
      submission('c3', 1, 'Labor 1', { status: 'done', points: 7.5 }),
    ],
  }
  await page.route(/\/rest\/v1\/course_(criteria|submissions)/, (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const rows = tables[url.pathname.split('/').at(-1)!]!
    const id = url.searchParams.get('id')?.replace(/^eq\./, '')
    if (req.method() === 'POST') {
      rows.push(req.postDataJSON() as Row)
      return route.fulfill({ status: 201, json: [] })
    }
    if (req.method() === 'PATCH') {
      Object.assign(rows.find((r) => r.id === id)!, req.postDataJSON())
      return route.fulfill({ status: 204 })
    }
    if (req.method() === 'DELETE') {
      rows.splice(rows.findIndex((r) => r.id === id), 1)
      return route.fulfill({ status: 204 })
    }
    return route.fulfill({ json: rows.slice(Number(url.searchParams.get('offset') ?? 0)) })
  })
  return tables
}
