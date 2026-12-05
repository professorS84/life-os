// Edge Function `push`: Web Push sender for task reminders (deployed with verify_jwt = false; it checks
// its own token). Deno runtime; not part of the Vite build.
//
//   GET                         → { publicKey } for PushManager.subscribe (generates the VAPID pair once)
//   POST {"action":"dispatch"}  → sends queued notifications; needs "Authorization: Bearer <secret>",
//                                 the Vault secret `push_dispatch_secret` that pg_cron sends
//
// Everything secret lives in Supabase Vault and is read over the built-in SUPABASE_DB_URL connection:
// nothing to configure by hand, and the VAPID private key never leaves Supabase.
import postgres from 'npm:postgres@3.4.5'
import webpush from 'npm:web-push@3.6.7'

const sql = postgres(Deno.env.get('SUPABASE_DB_URL') ?? '', { prepare: false, max: 2 })

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface Subscription {
  id: string
  endpoint: string
  keys: { p256dh: string; auth: string }
}
interface Delivery {
  id: string
  title: string
  body: string
  url: string
  subscriptions: Subscription[]
}
interface Result {
  id: string
  sent: number
  error: string | null
  gone: string[]
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

async function readSecrets(names: string[]): Promise<Record<string, string>> {
  const rows = await sql<{ name: string; decrypted_secret: string }[]>`
    select name, decrypted_secret from vault.decrypted_secrets where name in ${sql(names)}`
  return Object.fromEntries(rows.map((r) => [r.name, r.decrypted_secret]))
}

/** The VAPID pair from Vault; created on first use under an advisory lock (two calls agree). */
async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const names = ['push_vapid_public', 'push_vapid_private']
  let found = await readSecrets(names)
  if (!found.push_vapid_public || !found.push_vapid_private) {
    const keys = webpush.generateVAPIDKeys()
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('push_vapid_keys'))`
      const existing = await tx`select 1 from vault.secrets where name in ${tx(names)}`
      if (existing.length === 0) {
        await tx`select vault.create_secret(${keys.publicKey}, 'push_vapid_public', 'Web Push VAPID public key')`
        await tx`select vault.create_secret(${keys.privateKey}, 'push_vapid_private', 'Web Push VAPID private key')`
      }
    })
    found = await readSecrets(names)
  }
  return { publicKey: found.push_vapid_public, privateKey: found.push_vapid_private }
}

/** Constant-time comparison of the bearer token. */
function sameToken(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function sendOne(delivery: Delivery): Promise<Result> {
  const result: Result = { id: delivery.id, sent: 0, error: null, gone: [] }
  if (delivery.subscriptions.length === 0) {
    result.error = 'Нет подписок: уведомления не включены ни на одном устройстве'
    return result
  }
  const payload = JSON.stringify({
    title: delivery.title,
    body: delivery.body,
    url: delivery.url,
    tag: delivery.id,
  })
  const errors: string[] = []
  for (const sub of delivery.subscriptions) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, {
        TTL: 60 * 60,
        urgency: 'high',
        // Same topic = the push service replaces an undelivered copy instead of adding a second one.
        topic: delivery.id.replaceAll('-', ''),
      })
      result.sent++
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) result.gone.push(sub.id)
      const host = new URL(sub.endpoint).host
      errors.push(`${host}: ${status ?? ''} ${(error as Error).message}`.slice(0, 200))
    }
  }
  if (errors.length) result.error = errors.join('; ').slice(0, 500)
  return result
}

async function dispatch(): Promise<{ claimed: number; sent: number }> {
  const { publicKey, privateKey } = await vapidKeys()
  const subject = Deno.env.get('SUPABASE_URL') ?? 'https://supabase.com'
  webpush.setVapidDetails(subject, publicKey, privateKey)
  let claimed = 0
  let sent = 0
  // A few rounds at most: rows queued while sending go out in the same call.
  for (let round = 0; round < 5; round++) {
    const [{ batch }] = await sql<{ batch: Delivery[] }[]>`select private.push_claim() as batch`
    if (batch.length === 0) break
    claimed += batch.length
    const results = await Promise.all(batch.map(sendOne))
    sent += results.filter((r) => r.sent > 0).length
    await sql`select private.push_report(${sql.json(results as unknown as postgres.JSONValue)})`
  }
  return { claimed, sent }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  try {
    if (req.method === 'GET') {
      const { publicKey } = await vapidKeys()
      return json({ publicKey })
    }
    if (req.method === 'POST') {
      const body = (await req.json().catch(() => ({}))) as { action?: string }
      if (body.action !== 'dispatch') return json({ error: 'unknown action' }, 400)
      const { push_dispatch_secret: secret } = await readSecrets(['push_dispatch_secret'])
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (!secret || !sameToken(token, secret)) return json({ error: 'forbidden' }, 403)
      return json(await dispatch())
    }
    return json({ error: 'method not allowed' }, 405)
  } catch (error) {
    console.error(error)
    return json({ error: 'internal error' }, 500)
  }
})
