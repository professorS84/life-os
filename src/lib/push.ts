/**
 * Web Push in the browser: support check and the device subscription. No Supabase here; the
 * subscription is stored through src/data/push.ts. On iPhone push works only in the PWA installed on
 * the home screen (iOS 16.4+), and the subscribe call must run straight from a tap.
 */

export type PushSupport = 'ok' | 'install' | 'unsupported'

export interface PushSubscriptionData {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export function pushSupport(): PushSupport {
  if (isIos() && !isStandalone()) return 'install'
  const apis = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  return apis ? 'ok' : 'unsupported'
}

/** Short name of this device for the subscriptions list. */
export function deviceLabel(): string {
  const ua = navigator.userAgent
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/Android/.test(ua)) return 'Android'
  if (/Macintosh/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows'
  return 'Браузер'
}

/** The service worker registration; fails after a while in dev, where no worker is registered. */
export function pushRegistration(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Service worker is not active')), 8000),
    ),
  ])
}

function keyBytes(base64url: string): ArrayBuffer {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes.buffer
}

function sameKey(a: ArrayBuffer | null, b: ArrayBuffer): boolean {
  if (!a || a.byteLength !== b.byteLength) return false
  const x = new Uint8Array(a)
  const y = new Uint8Array(b)
  return x.every((byte, i) => byte === y[i])
}

export function subscriptionData(sub: PushSubscription): PushSubscriptionData {
  const json = sub.toJSON()
  return {
    endpoint: sub.endpoint,
    keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
  }
}

/** True when the subscription was made with the current server key. */
export function usesKey(sub: PushSubscription, publicKey: string): boolean {
  return sameKey(sub.options.applicationServerKey, keyBytes(publicKey))
}

/**
 * Subscribes this device. Call it straight from the tap handler with values loaded beforehand
 * (`existing` = getSubscription() on screen load): iOS shows the permission prompt only while the
 * tap is being handled, so `subscribe` must be the first awaited call. A subscription made with an
 * old key (the server key is new after a recovery) is replaced.
 */
export async function subscribePush(
  registration: ServiceWorkerRegistration,
  publicKey: string,
  existing: PushSubscription | null,
): Promise<PushSubscriptionData> {
  if (existing && usesKey(existing, publicKey)) return subscriptionData(existing)
  if (existing) await existing.unsubscribe()
  const sub = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyBytes(publicKey),
  })
  return subscriptionData(sub)
}

/** Unsubscribes this device; returns the endpoint to delete on the server. */
export async function unsubscribePush(
  registration: ServiceWorkerRegistration,
): Promise<string | null> {
  const sub = await registration.pushManager.getSubscription()
  if (!sub) return null
  await sub.unsubscribe()
  return sub.endpoint
}
