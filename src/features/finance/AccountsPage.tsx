import { Archive, ArchiveRestore, ArrowLeftRight, History, Plus, Scale, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Account, AccountPatch, Transaction } from '@/data/finance'
import { cn } from '@/lib/cn'
import { startOfMonth, useToday } from '@/lib/dates'
import { currencySymbol, formatMoney, listCurrencies, parseBalance } from '@/lib/money'
import { toast } from '@/lib/toast'
import { Button, Input } from '@/ui/controls'
import { Empty, ErrorState, Loading, Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import { OperationList } from './OperationList'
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
  useAccountUsage,
  useCategories,
  useCreateAccount,
  useDeleteAccount,
  useSetAccountBalance,
  useTransfers,
  useUpdateAccount,
  monthRange,
  TRANSFER_HISTORY_LIMIT,
} from './queries'
import { TransactionSheet } from './TransactionSheet'

/** Accounts with balances (SQL view), the total, and the archive. */
export function AccountsPage() {
  const today = useToday()
  const accounts = useAccounts()
  const balances = useBalances()
  const totals = useBalanceTotals()
  // null = closed, 'new' = create form, otherwise the id of the account being edited.
  const [sheet, setSheet] = useState<string | null>(null)
  const [history, setHistory] = useState(false)
  // The transfer form: 'new' = create, otherwise the transfer being edited.
  const [transfer, setTransfer] = useState<'new' | Transaction | null>(null)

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
              <div className="mt-2 flex flex-wrap gap-2">
                <Button onClick={() => setSheet('new')}>
                  <Plus size={16} /> Добавить счёт
                </Button>
                {active.length > 1 && (
                  <Button onClick={() => setTransfer('new')}>
                    <ArrowLeftRight size={16} /> Создать перевод
                  </Button>
                )}
                <Button onClick={() => setHistory(true)}>
                  <History size={16} /> История переводов
                </Button>
              </div>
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
      <TransferHistory
        open={history}
        onOpen={(t) => {
          setHistory(false)
          setTransfer(t)
        }}
        onClose={() => setHistory(false)}
      />
      <TransactionSheet
        open={transfer !== null}
        transaction={transfer === 'new' ? null : transfer}
        kind="transfer"
        range={monthRange(
          startOfMonth(transfer && transfer !== 'new' ? transfer.occurred_on : today),
        )}
        onClose={() => setTransfer(null)}
      />
    </Page>
  )
}

/** The latest transfers between accounts; tapping one opens it for editing. */
function TransferHistory(props: {
  open: boolean
  onOpen: (t: Transaction) => void
  onClose: () => void
}) {
  const transfers = useTransfers(props.open)
  const accounts = useAccounts().data ?? []
  const categories = useCategories().data ?? []
  let body
  if (transfers.data) {
    body = (
      <>
        <OperationList
          transactions={transfers.data}
          dayTotals={[]}
          accounts={accounts}
          categories={categories}
          perspective={null}
          onOpen={props.onOpen}
          emptyText="Переводов пока нет"
        />
        {transfers.data.length === TRANSFER_HISTORY_LIMIT && (
          <p className="text-faint mt-3 text-xs">
            Показаны последние {TRANSFER_HISTORY_LIMIT}. Более старые есть на «Операциях».
          </p>
        )}
      </>
    )
  } else if (transfers.isError) {
    body = <ErrorState error={transfers.error} onRetry={() => void transfers.refetch()} />
  } else {
    body = <Loading />
  }
  return (
    <Sheet open={props.open} onClose={props.onClose}>
      <h2 className="mb-3 text-lg font-medium">История переводов</h2>
      {body}
    </Sheet>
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

/** Searchable list of currencies (code or Russian name); RUB, USD, EUR first. */
function CurrencyPicker(props: { value: string; onChange: (code: string) => void }) {
  const [query, setQuery] = useState('')
  const [all] = useState(listCurrencies)
  const q = query.trim().toLowerCase()
  const shown = q
    ? all.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
    : all
  return (
    <div className="flex flex-col gap-1.5">
      <Input
        placeholder="Поиск валюты: рубль, USD, тенге"
        aria-label="Поиск валюты"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="border-line max-h-44 overflow-y-auto rounded-md border">
        {shown.map((c) => (
          <li key={c.code}>
            <button
              type="button"
              onClick={() => props.onChange(c.code)}
              className={cn(
                'flex w-full items-center gap-2 px-3 py-2 text-left text-sm',
                c.code === props.value ? 'bg-accent/15 text-fg' : 'text-muted',
              )}
            >
              <span className="w-12 font-medium">{c.code}</span>
              <span className="flex-1 truncate">{c.name}</span>
              <span>{currencySymbol(c.code)}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="text-faint px-3 py-2 text-sm">Ничего не найдено</li>}
      </ul>
    </div>
  )
}

function NewAccountForm(props: { onClose: () => void }) {
  const accounts = useAccounts().data ?? []
  const create = useCreateAccount()
  const [name, setName] = useState('')
  const [type, setType] = useState('card')
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY)
  const [initial, setInitial] = useState('')
  const [id] = useState(() => crypto.randomUUID())
  const balance = parseBalance(initial, currency)
  const valid = name.trim() !== '' && balance !== null

  function submit() {
    if (!valid || balance === null) return
    create.mutate({
      id,
      name: name.trim(),
      type,
      currency,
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
      <div className="text-muted text-sm">Валюта (потом не меняется): {currency}</div>
      <CurrencyPicker value={currency} onChange={setCurrency} />
      <label className="text-muted flex flex-col gap-1 text-sm">
        Остаток сейчас, {currencySymbol(currency)}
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

/**
 * Edit form: no Save button, each field writes itself (text fields on blur). The real balance is set
 * through an adjustment (SQL computes the difference); currency and opening balance are fixed.
 */
function AccountForm({ account, onClose }: { account: Account; onClose: () => void }) {
  const today = useToday()
  const update = useUpdateAccount()
  const remove = useDeleteAccount()
  const setBalance = useSetAccountBalance()
  const usage = useAccountUsage(account.id)
  const balance = useBalances().data?.find((b) => b.account_id === account.id)?.balance
  const [real, setReal] = useState('')
  // A new id per applied correction; reused only if the same request is resent.
  const [adjustmentId, setAdjustmentId] = useState(() => crypto.randomUUID())
  const save = (patch: AccountPatch) => update.mutate({ id: account.id, patch })
  const target = real.trim() === '' ? null : parseBalance(real, account.currency)

  function applyBalance() {
    if (target === null) {
      toast('Не похоже на сумму', { tone: 'error' })
      return
    }
    if (target === balance) {
      toast('Остаток уже такой')
      return
    }
    setBalance.mutate(
      { id: adjustmentId, accountId: account.id, target, on: today },
      {
        onSuccess: (diff) =>
          toast(
            `Остаток изменён: ${formatMoney(diff, account.currency, { sign: diff > 0 ? '+' : '-' })}`,
          ),
      },
    )
    setAdjustmentId(crypto.randomUUID())
    setReal('')
  }

  function onDelete() {
    const count = usage.data
    if (count === undefined) {
      toast('Проверяю, есть ли операции по счёту. Попробуйте через секунду.')
      return
    }
    if (count > 0) {
      if (account.hidden) {
        window.alert(
          `По счёту ${count} операций и платежей. Удалить нельзя, история пропадёт. Счёт уже в архиве.`,
        )
        return
      }
      if (
        window.confirm(
          `По счёту ${count} операций и платежей. Удалить нельзя, история пропадёт. Отправить счёт в архив?`,
        )
      )
        save({ hidden: true })
      return
    }
    if (!window.confirm(`Удалить счёт «${account.name}»? Операций по нему нет.`)) return
    remove.mutate(account.id)
    onClose()
  }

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
      <div className="text-muted flex justify-between text-sm">
        <span>Валюта: {account.currency}</span>
        <span>Начальный остаток: {formatMoney(account.initial_balance, account.currency)}</span>
      </div>

      <div className="border-line flex flex-col gap-2 rounded-lg border p-3">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-muted flex items-center gap-1.5">
            <Scale size={15} /> Изменить остаток
          </span>
          {balance !== undefined && (
            <span>
              сейчас <Balance value={balance} currency={account.currency} />
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            placeholder={`Фактический остаток, ${currencySymbol(account.currency)}`}
            aria-label="Фактический остаток"
            value={real}
            onChange={(e) => setReal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyBalance()}
            className={cn(real !== '' && target === null && 'border-danger')}
          />
          <Button variant="primary" disabled={target === null} onClick={applyBalance}>
            Применить
          </Button>
        </div>
        <div className="text-faint text-xs">
          Разница запишется корректировкой на сегодня. В доходах и расходах она не учитывается.
        </div>
      </div>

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
          <Button variant="danger" onClick={onDelete}>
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
