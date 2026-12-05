import type { PushSubscriptionData } from '@/lib/push'
import { supabase, unwrap } from './client'

/** VAPID public key from the `push` Edge Function (created there on first use). */
export async function getPushPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ publicKey: string }>('push', {
    method: 'GET',
  })
  if (error || !data?.publicKey) throw new Error(error?.message ?? 'No push key')
  return data.publicKey
}

/** Saves this device's subscription; the endpoint is unique, so saving again only refreshes it. */
export async function savePushSubscription(
  input: PushSubscriptionData & { device_label: string },
): Promise<void> {
  unwrap(await supabase.from('push_subscriptions').upsert(input, { onConflict: 'endpoint' }))
}

export async function deletePushSubscription(endpoint: string): Promise<void> {
  unwrap(await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint))
}

/** Is this endpoint stored on the server (it may have been removed after a 410 from the push service)? */
export async function hasPushSubscription(endpoint: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('endpoint', endpoint)
  if (error) throw new Error(error.message)
  return (count ?? 0) > 0
}

/** Queues a test notification; pg_cron sends it within a minute through the normal pipeline. */
export async function queueTestPush(id: string): Promise<void> {
  unwrap(
    await supabase.from('push_deliveries').upsert(
      {
        id,
        kind: 'test',
        title: 'Life OS',
        body: 'Проверка: уведомления работают',
        url: './#/more',
      },
      { onConflict: 'id', ignoreDuplicates: true },
    ),
  )
}

export interface TestDelivery {
  status: 'queued' | 'sending' | 'sent' | 'failed' | 'expired'
  error: string | null
  created_at: string
  sent_at: string | null
}

export async function getLastTestDelivery(): Promise<TestDelivery | null> {
  const { data, error } = await supabase
    .from('push_deliveries')
    .select('status, error, created_at, sent_at')
    .eq('kind', 'test')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? { ...data, status: data.status as TestDelivery['status'] } : null
}

/** Minutes before a task's time when its reminder comes (0 = at the time). */
export async function getReminderOffset(): Promise<number> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('reminder_offset_min')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data?.reminder_offset_min ?? 0
}

export async function setReminderOffset(minutes: number): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) throw new Error('Not signed in')
  unwrap(
    await supabase
      .from('user_settings')
      .update({ reminder_offset_min: minutes })
      .eq('user_id', userId),
  )
}
