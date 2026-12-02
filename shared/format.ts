import type { Currency } from './contracts/shop-settings'

/**
 * Formatters the app and the server both need (docs/standards/i18n.md → Money, numbers and dates):
 * the app shows them on screen (through app/utils/format.ts), the server writes them on slips
 * and Telegram messages. Dates are stored in UTC and shown in Phnom Penh time.
 */

const TIME_ZONE = 'Asia/Phnom_Penh'
/** `16 Nov 2026, 2:05 PM`: 12-hour time with AM/PM, in the shop's time zone. */
export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h12', timeZone: TIME_ZONE }).format(new Date(iso)).replace(/\b([ap])m\b/, (_, letter: string) => `${letter.toUpperCase()}M`)
}

/** Minor units per major unit: riel have no decimals, dollars have cents (spec T12). */
export const MINOR_DIGITS: Record<Currency, number> = { KHR: 0, USD: 2 }

/**
 * An amount in minor units, shown in its currency: `13,500៛`, `$12.50`, with Latin digits
 * (i18n.md → Digits). `Intl` only groups the digits: browsers' currency symbols differ, and the
 * paper tickets write `13,500៛`.
 */
export function formatMoney(minor: number, currency: Currency): string {
  const digits = MINOR_DIGITS[currency]
  const amount = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / 10 ** digits)
  return currency === 'KHR' ? `${amount}៛` : `$${amount}`
}
