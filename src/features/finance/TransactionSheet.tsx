import { Delete, Trash2 } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Account, DateRange, Transaction, TransactionKind } from '@/data/finance'
import { cn } from '@/lib/cn'
import { addDays, formatDay, useToday } from '@/lib/dates'
import {
  amountToInput,
  currencySymbol,
  formatMoney,
  parseAmount,
  partialAmountPattern,
} from '@/lib/money'
import { Button, Input } from '@/ui/controls'
import { Sheet } from '@/ui/Sheet'
import { DEFAULT_CURRENCY } from './parts'
import {
  useAccounts,
  useCategories,
  useCreateTransaction,
  useDeleteTransaction,
  useLastAccountId,
  useUpdateTransaction,
} from './queries'

type EntryKind = Exclude<TransactionKind, 'adjustment'>

const KINDS: Array<{ value: EntryKind; label: string }> = [
  { value: 'expense', label: 'Расход' },
  { value: 'income', label: 'Доход' },
  { value: 'transfer', label: 'Перевод' },
]
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫']

/** Next value of an amount text after a key press; invalid presses leave it unchanged. */
function typeKey(prev: string, key: string, currency: string): string {
  if (key === '⌫') return prev.slice(0, -1)
  let next: string
  if (key === ',') next = prev === '' ? '0,' : prev.includes(',') ? prev : prev + ','
  else next = prev === '0' ? key : prev + key
  return partialAmountPattern(currency).test(next) ? next : prev
}

const groupDigits = (text: string) => {
  const [int = '', frac] = text.split(',')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  return frac === undefined ? grouped : `${grouped},${frac}`
}

/** Account chip text: the currency code is added for accounts not in the default currency. */
export const accountLabel = (a: Pick<Account, 'name' | 'currency'>) =>
  a.currency === DEFAULT_CURRENCY ? a.name : `${a.name} · ${a.currency}`

/**
 * Add or edit a transaction. `transaction` null = new one. The form is mounted only while the sheet
 * is open, so every opening starts from fresh defaults. Balance adjustments open a read-only view.
 */
export function TransactionSheet(props: {
  open: boolean
  transaction: Transaction | null
  range: DateRange
  /** Account picked on the Operations screen: the default for a new operation. */
  accountId?: string | null
  onClose: () => void
}) {
  const t = props.transaction
  return (
    <Sheet open={props.open} onClose={props.onClose}>
      {t?.kind === 'adjustment' ? (
        <AdjustmentView transaction={t} range={props.range} onClose={props.onClose} />
      ) : (
        <TransactionForm
          key={t?.id ?? 'new'}
          transaction={t}
          range={props.range}
          preferredAccountId={props.accountId ?? null}
          onClose={props.onClose}
        />
      )}
    </Sheet>
  )
}

function Chip(props: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'h-8 shrink-0 rounded-full border px-3 text-sm whitespace-nowrap',
        props.active ? 'border-accent bg-accent/15 text-fg' : 'border-line text-muted',
      )}
    >
      {props.children}
    </button>
  )
}

function AmountDisplay(props: {
  text: string
  currency: string
  label?: string
  active: boolean
  income?: boolean
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'flex w-full items-baseline justify-end gap-2 rounded-md px-1 text-right',
        props.onClick && props.active && 'bg-raised',
      )}
    >
      {props.label && <span className="text-faint mr-auto text-xs">{props.label}</span>}
      <span
        className={cn(
          'font-semibold tabular-nums',
          props.label ? 'text-3xl' : 'text-4xl',
          props.income && 'text-accent',
          props.text === '' && 'text-faint',
        )}
      >
        {groupDigits(props.text === '' ? '0' : props.text)}
      </span>
      <span className="text-muted text-2xl">{currencySymbol(props.currency)}</span>
    </button>
  )
}

/**
 * Unlike detail sheets, this form has a submit button: the amount is typed key by key and a
 * half-typed amount must not be written. Amount first, own keypad (no system keyboard jump on iOS).
 * A transfer between accounts in different currencies has two amounts: sent and received.
 */
function TransactionForm(props: {
  transaction: Transaction | null
  range: DateRange
  preferredAccountId: string | null
  onClose: () => void
}) {
  const { transaction, range, onClose } = props
  const today = useToday()
  const accounts = useAccounts().data ?? []
  const categories = useCategories().data ?? []
  const lastAccountId = useLastAccountId().data ?? null
  const create = useCreateTransaction(range)
  const update = useUpdateTransaction(range)
  const remove = useDeleteTransaction(range)

  const active = accounts.filter((a) => !a.hidden)
  const [kind, setKind] = useState<EntryKind>((transaction?.kind as EntryKind) ?? 'expense')
  const [amount, setAmount] = useState(
    transaction ? amountToInput(transaction.amount, transaction.currency) : '',
  )
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.category_id ?? null)
  const [accountId, setAccountId] = useState(
    transaction?.account_id ??
      active.find((a) => a.id === props.preferredAccountId)?.id ??
      active.find((a) => a.id === lastAccountId)?.id ??
      active[0]?.id ??
      '',
  )
  const [toChoice, setToChoice] = useState(transaction?.to_account_id ?? '')
  const toAccountOfTransaction = accounts.find((a) => a.id === transaction?.to_account_id)
  const [toAmount, setToAmount] = useState(
    transaction?.to_amount && toAccountOfTransaction
      ? amountToInput(transaction.to_amount, toAccountOfTransaction.currency)
      : '',
  )
  // Which amount the keypad types into when a transfer has two.
  const [field, setField] = useState<'from' | 'to'>('from')
  const [date, setDate] = useState(transaction?.occurred_on ?? today)
  const [comment, setComment] = useState(transaction?.comment ?? '')
  // One id per opened form and a one-shot guard: a double tap never writes twice.
  const [newId] = useState(() => crypto.randomUUID())
  const submitted = useRef(false)

  // Accounts offered: active ones plus the archived account an edited transaction already uses.
  const offered = (current: string | null | undefined) =>
    accounts.filter((a) => !a.hidden || a.id === current)
  const fromAccounts = offered(transaction?.account_id)
  const toAccounts = offered(transaction?.to_account_id).filter((a) => a.id !== accountId)
  const toAccountId = toAccounts.some((a) => a.id === toChoice)
    ? toChoice
    : (toAccounts[0]?.id ?? '')
  const kindCategories = categories.filter(
    (c) => c.kind === kind && (!c.archived || c.id === categoryId),
  )
  const account = accounts.find((a) => a.id === accountId)
  const toAccount = accounts.find((a) => a.id === toAccountId)
  const currency = account?.currency ?? DEFAULT_CURRENCY
  const toCurrency = toAccount?.currency ?? currency
  const isTransfer = kind === 'transfer'
  const twoAmounts = isTransfer && toAccount !== undefined && toCurrency !== currency
  const typing: 'from' | 'to' = twoAmounts ? field : 'from'

  const parsed = parseAmount(amount, currency)
  const parsedTo = twoAmounts ? parseAmount(toAmount, toCurrency) : parsed
  const valid =
    parsed !== null &&
    account !== undefined &&
    (!isTransfer || (toAccountId !== '' && parsedTo !== null))

  function press(key: string) {
    if (typing === 'to') setToAmount((prev) => typeKey(prev, key, toCurrency))
    else setAmount((prev) => typeKey(prev, key, currency))
  }

  function submit() {
    if (!valid || parsed === null || submitted.current) return
    submitted.current = true
    const row = {
      kind,
      amount: parsed,
      currency,
      account_id: accountId,
      to_account_id: isTransfer ? toAccountId : null,
      to_amount: isTransfer ? parsedTo : null,
      category_id: isTransfer ? null : categoryId,
      occurred_on: date,
      comment: comment.trim() || null,
    }
    if (transaction) update.mutate({ id: transaction.id, patch: row })
    else create.mutate({ id: newId, ...row })
    onClose()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement) {
      if (event.key === 'Enter') submit()
      return
    }
    const key = event.key === '.' ? ',' : event.key === 'Backspace' ? '⌫' : event.key
    if (KEYS.includes(key)) {
      event.preventDefault()
      press(key)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      submit()
    }
  }

  const dateChips = [
    { label: 'Сегодня', value: today },
    { label: 'Вчера', value: addDays(today, -1) },
    { label: 'Позавчера', value: addDays(today, -2) },
  ]

  return (
    <div className="flex flex-col gap-3" onKeyDown={onKeyDown}>
      <div className="bg-raised grid grid-cols-3 gap-1 rounded-lg p-1">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => {
              if (k.value === kind) return
              setKind(k.value)
              setCategoryId(null)
              setField('from')
            }}
            className={cn(
              'h-8 rounded-md text-sm font-medium',
              kind === k.value ? 'bg-surface text-fg shadow-sm' : 'text-muted',
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      {twoAmounts ? (
        <div className="flex flex-col gap-1">
          <AmountDisplay
            label="Списано"
            text={amount}
            currency={currency}
            active={typing === 'from'}
            onClick={() => setField('from')}
          />
          <AmountDisplay
            label="Зачислено"
            text={toAmount}
            currency={toCurrency}
            active={typing === 'to'}
            onClick={() => setField('to')}
          />
        </div>
      ) : (
        <AmountDisplay text={amount} currency={currency} active income={kind === 'income'} />
      )}

      {isTransfer ? (
        <>
          <AccountRow
            label="Откуда"
            accounts={fromAccounts}
            value={accountId}
            onChange={setAccountId}
          />
          <AccountRow
            label="Куда"
            accounts={toAccounts}
            value={toAccountId}
            onChange={setToChoice}
          />
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {kindCategories.map((c) => (
              <Chip
                key={c.id}
                active={c.id === categoryId}
                onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
              >
                {c.icon ? `${c.icon} ${c.name}` : c.name}
              </Chip>
            ))}
            {kindCategories.length === 0 && (
              <span className="text-faint text-sm">
                Категорий нет, добавьте во вкладке «Категории»
              </span>
            )}
          </div>
          <AccountRow
            label="Счёт"
            accounts={fromAccounts}
            value={accountId}
            onChange={setAccountId}
          />
        </>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {dateChips.map((chip) => (
          <Chip key={chip.label} active={date === chip.value} onClick={() => setDate(chip.value)}>
            {chip.label}
          </Chip>
        ))}
        <Input
          type="date"
          aria-label="Дата"
          value={date}
          max={today}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="h-8 w-auto min-w-0 shrink px-2 text-sm"
        />
      </div>

      <Input
        placeholder="Заметка"
        aria-label="Заметка"
        value={comment}
        maxLength={500}
        onChange={(e) => setComment(e.target.value)}
      />

      <div className="grid grid-cols-3 gap-1.5">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={key === '⌫' ? 'Стереть' : key}
            onClick={() => press(key)}
            className="bg-raised active:bg-line flex h-12 items-center justify-center rounded-md text-xl font-medium select-none"
          >
            {key === '⌫' ? <Delete size={22} /> : key}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {transaction && (
          <Button
            variant="danger"
            onClick={() => {
              if (!window.confirm('Удалить операцию?')) return
              remove.mutate(transaction.id)
              onClose()
            }}
          >
            <Trash2 size={16} /> Удалить
          </Button>
        )}
        <Button
          variant="primary"
          className="h-12 flex-1 text-base"
          disabled={!valid}
          onClick={submit}
        >
          {transaction ? 'Сохранить' : 'Добавить'}
        </Button>
      </div>
    </div>
  )
}

/** A balance correction: shown, not edited (set a new real balance instead); can be deleted. */
function AdjustmentView(props: {
  transaction: Transaction
  range: DateRange
  onClose: () => void
}) {
  const { transaction: t, onClose } = props
  const today = useToday()
  const account = useAccounts().data?.find((a) => a.id === t.account_id)
  const remove = useDeleteTransaction(props.range)
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Корректировка остатка</h2>
      <div className="text-3xl font-semibold tabular-nums">
        {formatMoney(t.amount, t.currency, { sign: t.amount > 0 ? '+' : '-' })}
      </div>
      <div className="text-muted text-sm">
        {account ? accountLabel(account) : ''} · {formatDay(t.occurred_on, today)}
      </div>
      <p className="text-faint text-sm">
        Разница между фактическим остатком и посчитанным. В доходах и расходах не учитывается. Чтобы
        поправить ещё раз, укажите новый остаток в карточке счёта.
      </p>
      <div className="flex justify-between pt-1">
        <Button
          variant="danger"
          onClick={() => {
            if (!window.confirm('Удалить корректировку? Баланс счёта вернётся к посчитанному.'))
              return
            remove.mutate(t.id)
            onClose()
          }}
        >
          <Trash2 size={16} /> Удалить
        </Button>
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  )
}

function AccountRow(props: {
  label: string
  accounts: Account[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto">
      <span className="text-faint w-14 shrink-0 text-xs">{props.label}</span>
      {props.accounts.map((a) => (
        <Chip key={a.id} active={a.id === props.value} onClick={() => props.onChange(a.id)}>
          {accountLabel(a)}
        </Chip>
      ))}
      {props.accounts.length === 0 && <span className="text-faint text-sm">Нет других счетов</span>}
    </div>
  )
}
