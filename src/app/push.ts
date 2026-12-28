import { useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { isIOS, isStandalone } from './platform'

/** Reminders on this device (rule 47). The browser holds the subscription, the base — its copy to send to. */
export type PushState =
  | { kind: 'install' } // iOS gives notifications only to an app on the home screen
  | { kind: 'unsupported' }
  | { kind: 'denied' }
  | { kind: 'notReady' } // the server side is not set up yet
  | { kind: 'off'; publicKey: string }
  | { kind: 'on' }

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const toBase64Url = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function serverKey(): Promise<string | null> {
  const res = await fetch('/api/push')
  // 503 — PUSH_SECRET is missing; the dev server answers with the page itself
  if (res.status === 503 || !res.headers.get('content-type')?.includes('application/json')) return null
  if (!res.ok) throw new Error(`/api/push: ${res.status}`)
  return ((await res.json()) as { publicKey: string }).publicKey
}

async function current(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

async function save(sub: PushSubscription) {
  const { keys } = sub.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', { endpoint: sub.endpoint, p256dh: keys!.p256dh!, auth: keys!.auth! })
  if (error) throw error
}

export async function readPushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return { kind: 'install' }
  if (!supported()) return { kind: 'unsupported' }
  if (Notification.permission === 'denied') return { kind: 'denied' }
  const publicKey = await serverKey()
  if (!publicKey) return { kind: 'notReady' }
  const sub = await current()
  // a subscription made with another key no longer receives anything
  return sub && toBase64Url(sub.options.applicationServerKey) === publicKey ? { kind: 'on' } : { kind: 'off', publicKey }
}

/** Call straight from the tap: iOS shows the permission question only then. */
export async function enablePush(publicKey: string): Promise<'on' | 'denied'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'denied'
  await (await current())?.unsubscribe()
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
  try {
    await save(sub)
  } catch (e) {
    // never «on» here while the base knows nothing about it
    await sub.unsubscribe()
    throw e
  }
  return 'on'
}

export async function disablePush(): Promise<void> {
  const sub = await current()
  if (!sub) return
  const { error } = await supabase.rpc('delete_push_subscription', { endpoint: sub.endpoint })
  if (error) throw error
  await sub.unsubscribe()
}

export async function sendTestPush(): Promise<void> {
  const { error } = await supabase.rpc('send_test_reminder')
  if (error) throw error
}

/** At start the base gets this device's subscription again: it may have changed or been dropped on the server. */
export function useKeepReminders() {
  useEffect(() => {
    if (!supported() || Notification.permission !== 'granted') return
    // offline or not set up yet: the next start tries again, Настройки show the state
    void current().then((sub) => sub && save(sub)).catch(() => {})
  }, [])
}
