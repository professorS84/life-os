/**
 * Money is an integer number of minor units plus a currency code. Never floats: user input is parsed
 * digit by digit, output is built from the integer and remainder parts. The number of minor digits
 * follows the currency (RUB, USD: 2; JPY, KRW: 0), taken from the platform's Intl data.
 * Amounts from the API are JS numbers (Postgres bigint); safe up to 2^53 minor units.
 */

const MAX_MAJOR_DIGITS = 12
const FALLBACK_CURRENCIES = ['RUB', 'USD', 'EUR', 'CNY', 'KZT', 'TRY', 'AED', 'GBP', 'JPY']
/** Shown first in the currency picker. */
export const POPULAR_CURRENCIES = ['RUB', 'USD', 'EUR']

const groupFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const digitsCache = new Map<string, number>()
const symbolCache = new Map<string, string>()

/** Digits after the decimal separator for a currency (2 when the platform does not know it). */
export function minorDigits(currency: string): number {
  let digits = digitsCache.get(currency)
  if (digits === undefined) {
    try {
      digits =
        new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
          .maximumFractionDigits ?? 2
    } catch {
      digits = 2
    }
    digitsCache.set(currency, digits)
  }
  return digits
}

/** "₽", "$", "€", "¥"; the code itself when there is no short symbol. */
export function currencySymbol(currency: string): string {
  let symbol = symbolCache.get(currency)
  if (symbol === undefined) {
    try {
      symbol =
        new Intl.NumberFormat('ru-RU', {
          style: 'currency',
          currency,
          currencyDisplay: 'narrowSymbol',
        })
          .formatToParts(0)
          .find((p) => p.type === 'currency')?.value ?? currency
    } catch {
      symbol = currency
    }
    symbolCache.set(currency, symbol)
  }
  return symbol
}

/** Every ISO 4217 code the platform knows, with its Russian name, popular ones first. */
export function listCurrencies(): Array<{ code: string; name: string }> {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  let codes: string[]
  try {
    codes = intl.supportedValuesOf?.('currency') ?? FALLBACK_CURRENCIES
  } catch {
    codes = FALLBACK_CURRENCIES
  }
  let names: Intl.DisplayNames | null = null
  try {
    names = new Intl.DisplayNames(['ru'], { type: 'currency' })
  } catch {
    names = null
  }
  const rest = codes.filter((c) => !POPULAR_CURRENCIES.includes(c))
  return [...POPULAR_CURRENCIES, ...rest].map((code) => ({
    code,
    name: names?.of(code) ?? code,
  }))
}

/** Regex for an amount while it is being typed: digits, then a comma and the currency's decimals. */
export function partialAmountPattern(currency: string): RegExp {
  const digits = minorDigits(currency)
  return digits === 0
    ? new RegExp(`^\\d{0,${MAX_MAJOR_DIGITS}}$`)
    : new RegExp(`^\\d{0,${MAX_MAJOR_DIGITS}}(,\\d{0,${digits}})?$`)
}

/** "1 234,5" / "-1234.50" / "15" → minor units, or null. Zero and a leading minus are accepted here. */
function parseMinor(input: string, currency: string): number | null {
  const digits = minorDigits(currency)
  const text = input
    .replace(/[\s\u00a0]/g, '')
    .replace(',', '.')
    .replace('−', '-')
  const match = /^(-?)(\d+)(?:\.(\d*))?$/.exec(text)
  if (!match) return null
  const major = (match[2] ?? '').replace(/^0+(?=\d)/, '')
  const minor = match[3] ?? ''
  if (major.length > MAX_MAJOR_DIGITS || minor.length > digits) return null
  const value = Number(major) * 10 ** digits + Number(minor.padEnd(digits, '0') || '0')
  return match[1] === '-' ? -value : value
}

/** Transaction amount: positive, at most the currency's decimals, else null. */
export function parseAmount(input: string, currency: string): number | null {
  const value = parseMinor(input, currency)
  return value !== null && value > 0 ? value : null
}

/**
 * Keypad sum: "150+30,5−20" → minor units of the result when it is positive, else null. Each term
 * is parsed exactly like an amount, so no float ever appears. A trailing operator is ignored.
 */
export function evaluateAmount(input: string, currency: string): number | null {
  const parts = input.split(/([+−])/)
  let total = 0
  let sign = 1
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? ''
    if (i % 2 === 1) {
      sign = part === '+' ? 1 : -1
      continue
    }
    if (part === '' && i > 0 && i === parts.length - 1) break
    const value = parseMinor(part, currency)
    if (value === null || value < 0) return null
    total += sign * value
  }
  return total > 0 ? total : null
}

/** Balance (opening or real): empty = 0, may be negative (a card in debt). Null when unreadable. */
export function parseBalance(input: string, currency: string): number | null {
  return input.trim() === '' ? 0 : parseMinor(input, currency)
}

function split(minor: number, currency: string) {
  const digits = minorDigits(currency)
  const unit = 10 ** digits
  const abs = Math.abs(minor)
  return { digits, major: Math.trunc(abs / unit), rest: abs % unit }
}

/** Inverse of parseAmount for editing: 150050 RUB → "1500,5"; 150000 → "1500"; −500 → "-5". */
export function amountToInput(minor: number, currency: string): string {
  const { digits, major, rest } = split(minor, currency)
  const sign = minor < 0 ? '-' : ''
  if (rest === 0) return sign + String(major)
  return `${sign}${major},${String(rest).padStart(digits, '0').replace(/0+$/, '')}`
}

/** "1 234 ₽", "1 234,50 ₽"; `sign` adds "+" / "−" in front. Decimals are shown only when not zero. */
export function formatMoney(
  minor: number,
  currency: string,
  options: { sign?: '+' | '-' } = {},
): string {
  const { digits, major, rest } = split(minor, currency)
  const body = groupFormat.format(major) + (rest ? ',' + String(rest).padStart(digits, '0') : '')
  const sign = options.sign === '+' ? '+' : options.sign === '-' || minor < 0 ? '−' : ''
  return `${sign}${body}\u00a0${currencySymbol(currency)}`
}

/** Placeholder shown instead of a hidden balance. */
export const HIDDEN_MONEY = '•••'
