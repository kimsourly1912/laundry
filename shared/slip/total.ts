import type { PriceUnit } from '#shared/contracts/prices'
import type { Currency } from '#shared/contracts/shop-settings'
import type { SlipValues } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { convertMinor, ROUND_TO } from './currency'
import { pricedItems } from './pricing'

/**
 * The slip's calculated total (D56): each priced item's quantity times its price, added up and
 * rounded once: riel to the nearest 100 ៛ (half up), dollars to the cent. Prices are in the shop's
 * main currency; a slip in the other currency is converted at the shop's rate before rounding, and
 * has no calculated total without one. The counter's form and the server's save run this same
 * function, so a total the form calls "calculated" is the one saved.
 */

export interface TotalLine {
  key: string
  label: string
  unit: PriceUnit
  /** Pieces, kilograms, or 1 for a ticked service. */
  quantity: number
  /** Minor units of the prices' currency per unit. */
  unitPrice: number
}

export interface SlipTotal {
  lines: TotalLine[]
  /** Items entered on the slip with no price: left out of `amount`. */
  unpriced: { key: string, label: string }[]
  /** Minor units of the slip's currency, rounded; `null` when nothing priced was entered, or no rate converts it. */
  amount: number | null
}

/** A value as a quantity in hundredths (kg have two decimals), so the sum stays whole. */
function hundredths(value: SlipValues[string] | undefined): number {
  if (value === true) return 100
  if (typeof value === 'number' && value > 0) return Math.round(value * 100)
  return 0
}

interface TotalOptions {
  fields: readonly SvgSlipField[]
  /** Minor units of `priceCurrency` by item key. */
  prices: ReadonlyMap<string, number>
  values: SlipValues
  /** The slip's currency: what `amount` is in. */
  currency: Currency
  /** The prices' currency (the shop's main one); the slip's when not given. */
  priceCurrency?: Currency
  /** Whole riel per dollar, to convert between the two; `null`: none. */
  rate?: number | null
}

export function slipTotal(options: TotalOptions): SlipTotal {
  const { fields, prices, values, currency, priceCurrency = currency, rate = null } = options
  const lines: TotalLine[] = []
  const unpriced: SlipTotal['unpriced'] = []
  let sum = 0
  for (const item of pricedItems(fields)) {
    const quantity = item.fieldKeys.reduce((total, key) => total + hundredths(values[key]), 0)
    if (!quantity) continue
    const price = prices.get(item.key)
    if (price === undefined) {
      unpriced.push({ key: item.key, label: item.label })
      continue
    }
    lines.push({ key: item.key, label: item.label, unit: item.unit, quantity: quantity / 100, unitPrice: price })
    sum += quantity * price
  }
  if (!lines.length) return { lines, unpriced, amount: null }
  // `sum` is in hundredths of a minor unit of the prices' currency.
  if (priceCurrency !== currency) {
    if (!rate) return { lines, unpriced, amount: null }
    sum = Math.round(convertMinor(sum, { from: priceCurrency, to: currency, rate }))
  }
  // Half up, in whole numbers.
  const step = 100 * ROUND_TO[currency]
  return { lines, unpriced, amount: Math.floor((sum + step / 2) / step) * ROUND_TO[currency] }
}

interface UnpricedFieldsOptions {
  fields: readonly SvgSlipField[]
  /** Minor units by item key: the items that have a price. */
  prices: ReadonlyMap<string, number>
  values: SlipValues
}

/**
 * The fields the counter marks "No price" (D56): each one with a value (a count, a weight, a ticked
 * service) whose item has no price. Blank, zero and unticked fields are never marked.
 */
export function unpricedFieldKeys(options: UnpricedFieldsOptions): Set<string> {
  const { fields, prices, values } = options
  const keys = new Set<string>()
  for (const item of pricedItems(fields)) {
    if (prices.has(item.key)) continue
    for (const key of item.fieldKeys) if (hundredths(values[key])) keys.add(key)
  }
  return keys
}
