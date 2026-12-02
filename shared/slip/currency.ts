import type { Currency } from '#shared/contracts/shop-settings'

/**
 * Riel and dollars at a set rate: whole riel per dollar, e.g. 4,100. Since D59 slips are in dollars
 * and the platform's rate only works out their riel figure; a slip saved before D59 may be in riel
 * at its shop's own rate (D56). Nothing here reads a live rate.
 */

/** Riel: no coin below 100 ៛. Dollars: the cent. */
export const ROUND_TO: Record<Currency, number> = { KHR: 100, USD: 1 }

/** A price in minor units of `from`, as (unrounded) minor units of `to`. */
export function convertMinor(amount: number, options: { from: Currency, to: Currency, rate: number }): number {
  const { from, to, rate } = options
  if (from === to) return amount
  // KHR → USD cents: riel / rate × 100. USD cents → KHR: cents / 100 × rate.
  return from === 'KHR' ? amount * 100 / rate : amount * rate / 100
}

/** Rounded to what `currency` can be paid in (half up). */
export function roundMinor(amount: number, currency: Currency): number {
  const step = ROUND_TO[currency]
  return Math.floor(amount / step + 0.5 + 1e-9) * step
}

/**
 * A slip's total in `currency`, from its own amount: the amount itself in its own currency, or
 * converted at the slip's rate and rounded; `null` without an amount, or without a rate to convert.
 */
export function totalIn(currency: Currency, slip: { amount: number | null, currency: Currency, rate: number | null }): number | null {
  const { amount, rate } = slip
  if (amount === null) return null
  if (slip.currency === currency) return amount
  return rate ? roundMinor(convertMinor(amount, { from: slip.currency, to: currency, rate }), currency) : null
}

/** A dollar amount's riel figure (D59): cents at `rate`, to the nearest 100 ៛; `null` without both. */
export function rielOf(cents: number | null, rate: number | null | undefined): number | null {
  return totalIn('KHR', { amount: cents, currency: 'USD', rate: rate ?? null })
}
