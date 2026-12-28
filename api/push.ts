// Vercel Function: sends the reminders to Apple / Google push services. The database calls it (pg_cron → pg_net,
// migration 0027) with the subscriptions and the items of the day; the function itself has no access to the database.
// PUSH_SECRET (Vercel env = Vault «push_secret») both authorises the call and gives the VAPID key pair.
// Relative imports here and in every file they reach need «.js»: Vercel compiles file by file, Node resolves strictly.
import { createECDH, createHash, hkdfSync, timingSafeEqual } from 'node:crypto'
import { sendNotification, type RequestOptions } from 'web-push'
import { reminderMessage, remindersDue, type PushMessage } from '../src/lib/rules/reminders.js'
import type { TrackerItem } from '../src/lib/rules/tracker.js'

type Subscription = { id: string; endpoint: string; p256dh: string; auth: string }
type Call = { test: boolean; today: string; subscriptions: Subscription[]; items: TrackerItem[] }

const TEST: PushMessage = { title: 'Напоминания работают', body: 'Напишу за 2 дня до каждого дедлайна.', path: '/' }

/** The secret, or null while it is not set up (or clearly not the generated one). */
const pushSecret = () => {
  const secret = process.env.PUSH_SECRET?.trim() ?? ''
  return secret.length >= 32 ? secret : null
}

export function vapidKeys(secret: string) {
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(Buffer.from(hkdfSync('sha256', secret, '', 'life-hub vapid', 32)))
  const pad = (b: Buffer) => Buffer.concat([Buffer.alloc(32 - b.length), b])
  return { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: pad(ecdh.getPrivateKey()).toString('base64url') }
}

const sha = (s: string) => createHash('sha256').update(s).digest()

/** The public key the app subscribes with. */
export function GET(): Response {
  const secret = pushSecret()
  if (!secret) return Response.json({ error: 'PUSH_SECRET is not set' }, { status: 503 })
  return Response.json({ publicKey: vapidKeys(secret).publicKey }, { headers: { 'Cache-Control': 'no-store' } })
}

/** `done` — nothing more to do for this device today, `gone` — the device no longer accepts notifications. */
export async function POST(request: Request): Promise<Response> {
  const secret = pushSecret()
  if (!secret) return Response.json({ error: 'PUSH_SECRET is not set' }, { status: 503 })
  if (!timingSafeEqual(sha(request.headers.get('authorization') ?? ''), sha(`Bearer ${secret}`))) return Response.json({ error: 'unauthorized' }, { status: 401 })

  const { test, today, subscriptions, items } = (await request.json()) as Call
  const message = test ? TEST : reminderMessage(remindersDue(items, today), today)
  if (!message) return Response.json({ done: subscriptions.map((s) => s.id), gone: [], failed: [] })

  const origin = new URL(request.url).origin
  // Declarative Web Push (iOS 18.4+) shows this even if the service worker is gone; push-sw.js reads the same JSON.
  const payload = JSON.stringify({ web_push: 8030, notification: { title: message.title, body: message.body, lang: 'ru', tag: test ? 'test' : `due-${today}`, navigate: origin + message.path } })
  const options: RequestOptions = {
    vapidDetails: { subject: origin, ...vapidKeys(secret) },
    TTL: 86_400,
    urgency: 'high',
    topic: test ? 'test' : `due-${today}`,
    timeout: 10_000,
  }
  const result = { done: [] as string[], gone: [] as string[], failed: [] as (number | null)[] }
  await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, options)
        result.done.push(s.id)
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode ?? null
        if (status === 404 || status === 410) result.gone.push(s.id)
        else result.failed.push(status)
      }
    }),
  )
  // the push service's answer code only: no titles, no endpoints in the logs
  if (result.failed.length) console.error('push failed', result.failed)
  return Response.json(result)
}
