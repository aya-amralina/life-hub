import type { Page } from '@playwright/test'

type Row = Record<string, unknown>

const blank: Row = {
  type: null, status: null, priority: null, area: null, due_date: null, due_time: null, ready_by: null, starts_on: null, happens_on: null,
  happens_time: null, is_fixed: null, rollover_count: 0, week_id: null, hours_est: null, waiting_on: null, people: [], synergy: null, trap: null,
  data_status: null, next_step: null, outcome: null, source_id: null, done_at: null, sort_order: 0, updated_at: '2026-12-01T10:00:00Z',
  backup_for: null, passed: null, result_ask_on: null, series_id: null, step: null, notes: null, links: [],
}

/**
 * A stand-in for Supabase inside the browser page: every auth and REST request is answered here, nothing reaches a
 * real project. `statusSince: false` — a base where migration 0026 is not applied yet. Needs no keys and no test user, so these specs run anywhere.
 */
export async function mockBackend(page: Page, items: Row[], { statusSince = true } = {}) {
  const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 86_400
  const session = {
    access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp, role: 'authenticated' })}.${part({ s: 1 })}`,
    refresh_token: 'mock',
    token_type: 'bearer',
    expires_in: 86_400,
    expires_at: exp,
    user,
  }
  const rows = items.map((r, n) => ({
    id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    ...blank,
    source_id: `mock:${n}`,
    sort_order: n,
    ...r,
  })) as Row[]

  await page.route('**/auth/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/logout')) return route.fulfill({ status: 204 })
    return route.fulfill({ json: path.endsWith('/user') ? user : session })
  })
  await page.route('**/rest/v1/**', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (!url.pathname.endsWith('/items')) return route.fulfill({ json: [] })
    const id = url.searchParams.get('id')?.replace(/^eq\./, '')
    if (req.method() === 'POST') {
      const body = req.postDataJSON() as Row | Row[]
      rows.push(...[body].flat().map((r) => ({ ...blank, ...r })))
      return route.fulfill({ status: 201, json: [] })
    }
    if (req.method() === 'PATCH') {
      const row = rows.find((r) => r.id === id)
      if (row) {
        const patch = req.postDataJSON() as Row
        // the trigger of 0026: a new status gets its time unless the writer gives one
        const stamp = statusSince && 'status' in patch && patch.status !== row.status ? { status_since: new Date().toISOString() } : {}
        Object.assign(row, stamp, patch)
      }
      return route.fulfill({ status: 200, json: row ? [row] : [] })
    }
    if (req.method() === 'DELETE') {
      const at = rows.findIndex((r) => r.id === id)
      if (at >= 0) rows.splice(at, 1)
      return route.fulfill({ status: 204 })
    }
    if (id) return route.fulfill({ json: rows.filter((r) => r.id === id) })
    if (!statusSince && url.searchParams.get('select')?.includes('status_since')) {
      return route.fulfill({ status: 400, json: { code: '42703', message: 'column items.status_since does not exist', details: null, hint: null } })
    }
    // the app reads page by page until an empty one
    const from = Number(url.searchParams.get('offset') ?? 0)
    return route.fulfill({ json: rows.slice(from, from + Number(url.searchParams.get('limit') ?? 1000)) })
  })
  return rows
}

export async function mockLogin(page: Page) {
  await page.goto('/login')
  await page.getByLabel('E-mail').fill('test@example.com')
  await page.getByLabel('Пароль').fill('mock-password')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
}
