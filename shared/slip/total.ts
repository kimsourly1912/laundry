import type { PriceUnit } from '#shared/contracts/prices'
import type { SlipValues } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { pricedItems } from './pricing'

/**
 * The slip's calculated total (D56): each priced item's quantity times its price, added up and
 * rounded once to the cent (half up). Prices and slips are in dollars (D59); the riel figure is
 * worked out from the total afterwards (`rielOf`). The counter's form and the server's save run
 * this same function, so a total the form calls "calculated" is the one saved.
 */

export interface TotalLine {
  key: string
  label: string
  unit: PriceUnit
  /** Pieces, kilograms, or 1 for a ticked service. */
  quantity: number
  /** Cents per unit. */
  unitPrice: number
}

export interface SlipTotal {
  lines: TotalLine[]
  /** Items entered on the slip with no price: left out of `amount`. */
  unpriced: { key: string, label: string }[]
  /** Cents, rounded; `null` when nothing priced was entered. */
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
  /** Cents by item key. */
  prices: ReadonlyMap<string, number>
  values: SlipValues
}

export function slipTotal(options: TotalOptions): SlipTotal {
  const { fields, prices, values } = options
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
  // `sum` is in hundredths of a cent: half up to the cent, in whole numbers.
  return { lines, unpriced, amount: Math.floor((sum + 50) / 100) }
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
