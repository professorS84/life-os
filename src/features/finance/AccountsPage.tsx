import { Archive, ArchiveRestore, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Account, AccountPatch } from '@/data/finance'
import { cn } from '@/lib/cn'
import { amountToInput, parseBalance } from '@/lib/money'
import { toast } from '@/lib/toast'
import { Button, Input } from '@/ui/controls'
import { Empty, Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import {
  ACCOUNT_TYPES,
  accountIcon,
  Balance,
  DEFAULT_CURRENCY,
  HideBalancesButton,
  QueriesGate,
} from './parts'
import {
  useAccounts,
  useBalances,
  useBalanceTotals,
  useCreateAccount,
  useDeleteAccount,
  useUpdateAccount,
} from './queries'

/** Accounts with balances (SQL view), the total, and the archive. */
export function AccountsPage() {
  const accounts = useAccounts()
  const balances = useBalances()
  const totals = useBalanceTotals()
  // null = closed, 'new' = create form, otherwise the id of the account being edited.
  const [sheet, setSheet] = useState<string | null>(null)

  return (
    <Page title="Счета" actions={<HideBalancesButton />}>
      <QueriesGate queries={[accounts, balances, totals]}>
        {() => {
          const list = accounts.data ?? []
          const balance = new Map((balances.data ?? []).map((b) => [b.account_id, b.balance]))
          const active = list.filter((a) => !a.hidden)
          const archived = list.filter((a) => a.hidden)
          const row = (a: Account) => {
            const Icon = accountIcon(a.type)
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setSheet(a.id)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                >
                  <Icon size={18} className="text-muted shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{a.name}</span>
                    {!a.include_in_total && (
                      <span className="text-faint block text-xs">Не входит в итог</span>
                    )}
                  </span>
                  <Balance value={balance.get(a.id) ?? a.initial_balance} currency={a.currency} />
                </button>
              </li>
            )
          }
          return (
            <>
              <div className="bg-surface border-line mb-4 flex items-baseline justify-between rounded-lg border px-3 py-2.5">
                <span className="text-muted text-sm">Всего</span>
                <span className="flex flex-col items-end text-lg font-semibold">
                  {(totals.data ?? []).map((t) => (
                    <Balance key={t.currency} value={t.total} currency={t.currency} />
                  ))}
                  {(totals.data ?? []).length === 0 && (
                    <Balance value={0} currency={DEFAULT_CURRENCY} />
                  )}
                </span>
              </div>
              {active.length === 0 ? (
                <Empty>Счетов пока нет</Empty>
              ) : (
                <ul className="bg-surface border-line divide-line divide-y rounded-lg border">
                  {active.map(row)}
                </ul>
              )}
              <Button className="mt-2" onClick={() => setSheet('new')}>
                <Plus size={16} /> Добавить счёт
              </Button>
              {archived.length > 0 && (
                <details className="mt-6">
                  <summary className="text-muted cursor-pointer text-sm">
                    Архив ({archived.length})
                  </summary>
                  <ul className="bg-surface border-line divide-line mt-2 divide-y rounded-lg border opacity-70">
                    {archived.map(row)}
                  </ul>
                </details>
              )}
            </>
          )
        }}
      </QueriesGate>
      <AccountSheet id={sheet} onClose={() => setSheet(null)} />
    </Page>
  )
}

function AccountSheet(props: { id: string | null; onClose: () => void }) {
  const account = useAccounts().data?.find((a) => a.id === props.id)
  return (
    <Sheet open={props.id !== null} onClose={props.onClose}>
      {props.id === 'new' ? (
        <NewAccountForm onClose={props.onClose} />
      ) : (
        account && <AccountForm key={account.id} account={account} onClose={props.onClose} />
      )}
    </Sheet>
  )
}

function TypeChips(props: { value: string; onChange: (type: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ACCOUNT_TYPES.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => props.onChange(t.value)}
          className={cn(
            'h-8 rounded-full border px-3 text-sm',
            props.value === t.value
              ? 'border-accent bg-accent/15 text-fg'
              : 'border-line text-muted',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

function NewAccountForm(props: { onClose: () => void }) {
  const accounts = useAccounts().data ?? []
  const create = useCreateAccount()
  const [name, setName] = useState('')
  const [type, setType] = useState('card')
  const [initial, setInitial] = useState('')
  const [id] = useState(() => crypto.randomUUID())
  const balance = parseBalance(initial)
  const valid = name.trim() !== '' && balance !== null

  function submit() {
    if (!valid || balance === null) return
    create.mutate({
      id,
      name: name.trim(),
      type,
      currency: DEFAULT_CURRENCY,
      initial_balance: balance,
      sort: Math.max(0, ...accounts.map((a) => a.sort)) + 1,
    })
    props.onClose()
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <h2 className="text-lg font-medium">Новый счёт</h2>
      <Input
        placeholder="Название"
        aria-label="Название"
        value={name}
        maxLength={100}
        onChange={(e) => setName(e.target.value)}
      />
      <TypeChips value={type} onChange={setType} />
      <label className="text-muted flex flex-col gap-1 text-sm">
        Остаток сейчас, ₽
        <Input
          inputMode="decimal"
          placeholder="0"
          value={initial}
          onChange={(e) => setInitial(e.target.value)}
          className={cn(balance === null && 'border-danger')}
        />
      </label>
      <Button type="submit" variant="primary" disabled={!valid}>
        Создать
      </Button>
    </form>
  )
}

/** Edit form: no Save button, each field writes itself (text fields on blur). */
function AccountForm({ account, onClose }: { account: Account; onClose: () => void }) {
  const update = useUpdateAccount()
  const remove = useDeleteAccount()
  const save = (patch: AccountPatch) => update.mutate({ id: account.id, patch })

  return (
    <div className="flex flex-col gap-3">
      <Input
        defaultValue={account.name}
        aria-label="Название"
        maxLength={100}
        className="text-lg font-medium"
        onBlur={(e) => {
          const name = e.target.value.trim()
          if (name && name !== account.name) save({ name })
        }}
      />
      <TypeChips value={account.type} onChange={(type) => save({ type })} />
      <label className="text-muted flex flex-col gap-1 text-sm">
        Начальный остаток, ₽ (на момент создания счёта)
        <Input
          inputMode="decimal"
          defaultValue={amountToInput(account.initial_balance)}
          onBlur={(e) => {
            const value = parseBalance(e.target.value)
            if (value === null) {
              toast('Не похоже на сумму', { tone: 'error' })
              e.target.value = amountToInput(account.initial_balance)
            } else if (value !== account.initial_balance) save({ initial_balance: value })
          }}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[var(--accent)]"
          checked={account.include_in_total}
          onChange={(e) => save({ include_in_total: e.target.checked })}
        />
        Учитывать в общем итоге
      </label>

      <div className="flex flex-wrap justify-between gap-2 pt-1">
        <div className="flex gap-1">
          <Button onClick={() => save({ hidden: !account.hidden })}>
            {account.hidden ? (
              <>
                <ArchiveRestore size={16} /> Вернуть
              </>
            ) : (
              <>
                <Archive size={16} /> В архив
              </>
            )}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (
                !window.confirm(
                  `Удалить счёт «${account.name}»? Это возможно, только если по нему нет операций.`,
                )
              )
                return
              remove.mutate(account.id)
              onClose()
            }}
          >
            <Trash2 size={16} /> Удалить
          </Button>
        </div>
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  )
}
