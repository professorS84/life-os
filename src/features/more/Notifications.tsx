import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, BellOff, Send } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import {
  deletePushSubscription,
  getLastTestDelivery,
  getPushPublicKey,
  getReminderOffset,
  hasPushSubscription,
  queueTestPush,
  savePushSubscription,
  setReminderOffset,
  type TestDelivery,
} from '@/data/push'
import { cn } from '@/lib/cn'
import { useOptimisticMutation } from '@/lib/optimistic'
import {
  deviceLabel,
  pushRegistration,
  pushSupport,
  subscribePush,
  subscriptionData,
  unsubscribePush,
  usesKey,
} from '@/lib/push'
import { toast } from '@/lib/toast'
import { Button } from '@/ui/controls'

const keys = {
  publicKey: ['push', 'public-key'] as const,
  offset: ['settings', 'reminder-offset'] as const,
  lastTest: ['push', 'last-test'] as const,
}

const OFFSETS = [
  { value: 0, label: 'В срок' },
  { value: 10, label: 'За 10 мин' },
  { value: 30, label: 'За 30 мин' },
  { value: 60, label: 'За 1 час' },
]

const timeFormat = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
})

function testStatus(test: TestDelivery): string {
  if (test.status === 'queued' || test.status === 'sending') {
    return 'Тестовое уведомление в очереди, придёт в течение минуты…'
  }
  if (test.status === 'sent') {
    return `Тестовое отправлено в ${timeFormat.format(new Date(test.sent_at ?? test.created_at))}`
  }
  if (test.status === 'expired') return 'Тестовое не отправлено: очередь не обработана вовремя'
  return `Тестовое не отправлено: ${test.error ?? 'неизвестная ошибка'}`
}

/**
 * «Уведомления» in «Ещё»: turn push on for this device, send a test, choose how early task
 * reminders come. Reminders come for every open task with a time, recurring ones included.
 */
export function NotificationsSection() {
  const support = pushSupport()
  const client = useQueryClient()
  const publicKey = useQuery({
    queryKey: keys.publicKey,
    queryFn: getPushPublicKey,
    enabled: support === 'ok',
    staleTime: Infinity,
  })
  const offset = useQuery({ queryKey: keys.offset, queryFn: getReminderOffset })
  const setOffset = useOptimisticMutation<number, number>({
    queryKey: keys.offset,
    mutationFn: setReminderOffset,
    update: (_old, minutes) => minutes,
    errorMessage: 'Не удалось сохранить время напоминания',
  })
  const lastTest = useQuery({
    queryKey: keys.lastTest,
    queryFn: getLastTestDelivery,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'queued' || status === 'sending' ? 5000 : false
    },
  })

  // This device: its registration and current subscription, loaded before any tap (iOS needs the
  // subscribe call to start inside the tap handler).
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const [existing, setExisting] = useState<PushSubscription | null>(null)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [permission, setPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'default',
  )

  useEffect(() => {
    if (support !== 'ok' || !publicKey.data) return
    const key = publicKey.data
    let cancelled = false
    ;(async () => {
      try {
        const reg = await pushRegistration()
        const sub = await reg.pushManager.getSubscription()
        const active = sub !== null && usesKey(sub, key)
        // Re-save a live subscription: the server drops endpoints the push service rejected.
        if (active && !(await hasPushSubscription(sub.endpoint))) {
          await savePushSubscription({ ...subscriptionData(sub), device_label: deviceLabel() })
        }
        if (cancelled) return
        setRegistration(reg)
        setExisting(sub)
        setEnabled(active)
      } catch {
        if (!cancelled) setEnabled(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [support, publicKey.data])

  async function enable() {
    if (!registration || !publicKey.data || busy) return
    setBusy(true)
    try {
      // First await in the tap handler: iOS shows the permission prompt here.
      const data = await subscribePush(registration, publicKey.data, existing)
      await savePushSubscription({ ...data, device_label: deviceLabel() })
      setExisting(await registration.pushManager.getSubscription())
      setEnabled(true)
      toast('Уведомления включены')
    } catch {
      const now = 'Notification' in window ? Notification.permission : 'default'
      setPermission(now)
      toast(
        now === 'denied'
          ? 'Уведомления запрещены. Разрешите их в настройках iPhone.'
          : 'Не удалось включить уведомления. Повторите попытку.',
        { tone: 'error' },
      )
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    if (!registration || busy) return
    setBusy(true)
    try {
      const endpoint = await unsubscribePush(registration)
      if (endpoint) await deletePushSubscription(endpoint)
      setExisting(null)
      setEnabled(false)
      toast('Уведомления на этом устройстве выключены')
    } catch {
      toast('Не удалось выключить уведомления', { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    try {
      await queueTestPush(crypto.randomUUID())
      await client.invalidateQueries({ queryKey: keys.lastTest })
    } catch {
      toast('Не удалось поставить тестовое уведомление в очередь', { tone: 'error' })
    }
  }

  let deviceState: ReactNode
  if (support === 'install') {
    deviceState = (
      <p className="text-muted text-sm">
        На iPhone уведомления работают только в приложении на экране «Домой» (iOS 16.4 и новее): в
        Safari «Поделиться» → «На экран Домой», затем откройте Life OS с иконки.
      </p>
    )
  } else if (support === 'unsupported') {
    deviceState = (
      <p className="text-muted text-sm">
        Этот браузер не поддерживает push-уведомления. На iPhone нужна iOS 16.4 или новее.
      </p>
    )
  } else if (permission === 'denied') {
    deviceState = (
      <p className="text-muted text-sm">
        Уведомления запрещены. Разрешите их: Настройки iPhone → Уведомления → Life OS.
      </p>
    )
  } else if (publicKey.isError) {
    deviceState = (
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted text-sm">Не удалось связаться с сервером уведомлений.</p>
        <Button onClick={() => void publicKey.refetch()}>Повторить</Button>
      </div>
    )
  } else if (enabled === null) {
    deviceState = <p className="text-muted text-sm">Проверяю это устройство…</p>
  } else if (enabled) {
    deviceState = (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-accent mr-auto flex items-center gap-1 text-sm">
          <Bell size={16} /> Включены на этом устройстве
        </span>
        <Button onClick={sendTest}>
          <Send size={16} /> Тестовое
        </Button>
        <Button onClick={disable} disabled={busy}>
          <BellOff size={16} /> Выключить
        </Button>
      </div>
    )
  } else {
    deviceState = (
      <Button variant="primary" onClick={enable} disabled={busy || !registration}>
        <Bell size={16} /> Включить уведомления
      </Button>
    )
  }

  return (
    <section className="border-line bg-surface mt-3 flex flex-col gap-3 rounded-lg border p-3">
      <div>
        <div className="text-muted text-xs">Уведомления</div>
        <div className="text-faint text-xs">
          Напоминания по задачам со временем, в том числе повторяющимся.
        </div>
      </div>
      {deviceState}
      {lastTest.data && <p className="text-faint text-xs">{testStatus(lastTest.data)}</p>}
      <div>
        <div className="text-muted mb-1 text-xs">Когда напоминать</div>
        <div className="bg-raised flex rounded-md p-0.5">
          {OFFSETS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setOffset.mutate(o.value)}
              className={cn(
                'flex-1 rounded px-1 py-1.5 text-sm',
                (offset.data ?? 0) === o.value ? 'bg-surface text-fg shadow-sm' : 'text-muted',
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
