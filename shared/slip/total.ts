import type { PriceUnit } from '#shared/contracts/prices'
import type { Currency } from '#shared/contracts/shop-settings'
import type { SlipValues } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { pricedItems } from './pricing'

/**
 * The slip's calculated total (D56): each priced item's quantity times its price, added up and
 * rounded once: riel to the nearest 100 ៛ (half up), dollars to the cent. The counter's form and the
 * server's save run this same function, so a total the form calls "calculated" is the one saved.
 */

export interface TotalLine {
  key: string
  label: string
  unit: PriceUnit
  /** Pieces, kilograms, or 1 for a ticked service. */
  quantity: number
  /** Minor units per unit. */
  unitPrice: number
}

export interface SlipTotal {
  lines: TotalLine[]
  /** Items entered on the slip with no price: left out of `amount`. */
  unpriced: { key: string, label: string }[]
  /** Minor units, rounded; `null` when nothing priced was entered. */
  amount: number | null
}

/** Riel: no coin below 100 ៛. Dollars: the cent. */
const ROUND_TO: Record<Currency, number> = { KHR: 100, USD: 1 }

/** A value as a quantity in hundredths (kg have two decimals), so the sum stays whole. */
function hundredths(value: SlipValues[string] | undefined): number {
  if (value === true) return 100
  if (typeof value === 'number' && value > 0) return Math.round(value * 100)
  return 0
}

export function slipTotal(options: { fields: readonly SvgSlipField[], prices: ReadonlyMap<string, number>, values: SlipValues, currency: Currency }): SlipTotal {
  const { fields, prices, values, currency } = options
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
  // Half up: `sum` is in hundredths of a minor unit.
  const step = 100 * ROUND_TO[currency]
  return { lines, unpriced, amount: Math.floor((sum + step / 2) / step) * ROUND_TO[currency] }
}
