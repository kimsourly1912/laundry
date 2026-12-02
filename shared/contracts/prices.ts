import * as v from 'valibot'
import { versionSchema } from './common'
import type { Currency } from './shop-settings'
import { svgFieldKeySchema } from './svg-slip-template'
import { AMOUNT_MAX } from '#shared/slip/values'

/**
 * The shop's prices (D56): the owner types an amount for each item the active slip can price. A
 * price is in the shop's main currency; one in another currency counts as unset. Prices make the
 * counter's calculated total; a missing one never blocks a slip.
 */

export const PRICE_UNITS = ['piece', 'kg', 'flat'] as const
export type PriceUnit = typeof PRICE_UNITS[number]

/** At most one row per field of a template (60), so one save holds them all. */
export const PRICE_ITEMS_MAX = 60

/** One priced item of the active slip, with its price when it has one. */
export interface PriceItem {
  key: string
  label: string
  unit: PriceUnit
  /** Minor units of the list's currency; `null`: no price yet. */
  amount: number | null
  /** Send it back to change the price; `null` before the first price. */
  version: number | null
}

/** `GET /api/shop/prices`: the active slip's items in fill order, priced in `currency`. */
export interface PriceList {
  currency: Currency
  items: PriceItem[]
}

/**
 * `PUT /api/shop/prices`: the changed rows, each at the version read (`null` for a first price).
 * `amount: null` clears a price. All saved in one write, or none (409 when one is stale).
 */
export const savePricesSchema = v.strictObject({
  items: v.pipe(
    v.array(v.strictObject({
      key: svgFieldKeySchema,
      amount: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(AMOUNT_MAX))),
      version: v.nullable(versionSchema),
    })),
    v.minLength(1),
    v.maxLength(PRICE_ITEMS_MAX),
    v.check(items => new Set(items.map(item => item.key)).size === items.length, 'List each item once.'),
  ),
})
export type SavePricesInput = v.InferOutput<typeof savePricesSchema>

/** `GET /api/platform/shops/:shopId/prices`: progress only; the platform never sees amounts. */
export interface PriceProgress {
  needed: number
  set: number
}
