import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as webpush from 'web-push'
import { GET, POST, vapidKeys } from '../../api/push'

vi.mock('web-push', async (original) => ({ ...(await original<typeof webpush>()), sendNotification: vi.fn() }))

const SECRET = 'a'.repeat(64)
const root = join(__dirname, '../..')
const device = (id: string) => ({ id, endpoint: `https://web.push.apple.com/${id}`, p256dh: 'p', auth: 'a' })
const item = { id: 'i1', sphere: 'work', title: 'Release', status: 'Offen', type: 'Aufgabe', area: null, due_date: '2026-12-31', happens_on: null, is_fixed: null, done_at: null, sort_order: 0 }
const call = (body: object, token = SECRET) =>
  POST(new Request('https://app.example/api/push', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ test: false, today: '2026-12-29', subscriptions: [device('d1')], items: [item], ...body }) }))

describe('api/push', () => {
  const send = vi.mocked(webpush.sendNotification)
  beforeEach(() => {
    vi.stubEnv('PUSH_SECRET', SECRET)
    send.mockReset().mockResolvedValue({ statusCode: 201, body: '', headers: {} })
  })

  it('without the secret says so; with it gives the key derived from it', async () => {
    expect(await GET().json()).toEqual({ publicKey: vapidKeys(SECRET).publicKey })
    vi.stubEnv('PUSH_SECRET', '')
    expect(GET().status).toBe(503)
    expect((await call({}, '')).status).toBe(503)
  })

  it('the derived keys sign and encrypt a real push request', () => {
    const browser = webpush.generateVAPIDKeys() // a P-256 key, as a browser's p256dh
    const r = webpush.generateRequestDetails({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: browser.publicKey, auth: Buffer.alloc(16, 1).toString('base64url') } }, 'hi', { vapidDetails: { subject: 'https://app.example', ...vapidKeys(SECRET) } })
    expect(r.headers.Authorization).toContain(vapidKeys(SECRET).publicKey)
  })

  it('refuses a wrong secret and sends nothing', async () => {
    expect((await call({}, 'b'.repeat(64))).status).toBe(401)
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the reminder; the notification opens the item', async () => {
    expect(await (await call({})).json()).toEqual({ done: ['d1'], gone: [], failed: [] })
    expect(JSON.parse(send.mock.calls[0]![1] as string)).toMatchObject({ web_push: 8030, notification: { title: 'Через 2 дня, Чт 31.12', body: 'Release', navigate: 'https://app.example/item/i1' } })
  })

  it('nothing due: the devices are done, no push; a trial is always sent', async () => {
    expect(await (await call({ items: [] })).json()).toMatchObject({ done: ['d1'] })
    expect(send).not.toHaveBeenCalled()
    await call({ items: [], test: true })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('tells expired devices from failures that are worth another try', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    send.mockImplementation(async (s) => {
      if (s.endpoint.endsWith('old')) throw Object.assign(new Error(), { statusCode: 410 })
      if (s.endpoint.endsWith('busy')) throw Object.assign(new Error(), { statusCode: 503 })
      return { statusCode: 201, body: '', headers: {} }
    })
    expect(await (await call({ subscriptions: ['ok', 'old', 'busy'].map(device) })).json()).toEqual({ done: ['ok'], gone: ['old'], failed: [503] })
  })

  it('every file the function reaches uses relative imports with «.js» — otherwise it crashes only on Vercel', () => {
    const seen = new Set<string>()
    const bad: string[] = []
    const visit = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      for (const [, from] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\b.*?from '([^']+)'/gm)) {
        if (from!.startsWith('@/') || (from!.startsWith('.') && !from!.endsWith('.js'))) bad.push(`${relative(root, file)}: ${from}`)
        else if (from!.startsWith('.')) visit(join(dirname(file), from!.replace(/\.js$/, '.ts')))
      }
    }
    for (const f of readdirSync(join(root, 'api'))) visit(join(root, 'api', f))
    expect(seen.size).toBeGreaterThan(4)
    expect(bad).toEqual([])
  })
})
