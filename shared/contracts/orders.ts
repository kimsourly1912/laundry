import * as v from 'valibot'
import type { PriceUnit } from './prices'
import type { Currency } from './shop-settings'
import { idSchema, optionalParam, pageQuerySchema, versionSchema } from './common'
import { keySchema, MAX_ELEMENTS, MAX_GROUPS, TEXT_FIELD_MAX } from './slip-design'
import type { SlipDesign, SlipShop } from './slip-design'
import { AMOUNT_MAX } from '#shared/slip/values'

/**
 * The shop's saved slips (`/api/shop/orders`, plan §3): a filled slip. The owner fills the shop's
 * activated template version; the server sets the number, the day and the version, and checks
 * every value against that version.
 */

export const ORDER_STATUSES = ['open', 'picked_up', 'cancelled'] as const
export type OrderStatus = typeof ORDER_STATUSES[number]

/**
 * Where an open order's work is (D39, product notes → order lifecycle): Received, In progress,
 * Ready. Apart from `status`, so the stored statuses and everything that reads them stay as they
 * are; a picked-up or cancelled order keeps the stage it ended in.
 */
export const ORDER_STAGES = ['received', 'in_progress', 'ready'] as const
export type OrderStage = typeof ORDER_STAGES[number]

/** One value of a slip (`SlipValues`): a number, a text, a ticked box, a chosen option's id. */
const slipValueSchema = v.union([
  v.pipe(v.number(), v.finite()),
  v.pipe(v.string(), v.maxLength(TEXT_FIELD_MAX)),
  v.boolean(),
])

export const TOTAL_SOURCES = ['calculated', 'manual'] as const
export type TotalSource = typeof TOTAL_SOURCES[number]

/**
 * How a slip's total was made (D56), kept with the slip so a past total stays explainable after
 * prices change: the priced lines, what they came to, and whether the owner kept that or typed
 * another amount. `null` on a slip without a total, and on slips saved before D56.
 */
export interface OrderPricing {
  source: TotalSource
  /** Minor units of the slip's currency; `null` when nothing priced was entered (or, before D59, no rate converted it). */
  calculated: number | null
  /** Unit prices in `priceCurrency`. */
  lines: { key: string, label: string, unit: PriceUnit, quantity: number, unitPrice: number }[]
  /** Entered items with no price: left out of `calculated`. */
  unpriced: { key: string, label: string }[]
  /** What the prices were in: `USD` since D59; a slip saved before may say `KHR`. */
  priceCurrency: Currency
  /**
   * Since D59: the platform's riel per dollar when saved, for the riel figure (`null`: none set).
   * Before: the rate a slip in the shop's other currency was converted at.
   */
  rate: number | null
}

/**
 * `POST /api/shop/orders` with an `Idempotency-Key` header. `templateVersionId` is the version the
 * owner filled: the server accepts it only while it is the shop's activated version (409
 * `TEMPLATE_CHANGED` otherwise), so a value is never stored against a version the owner didn't see.
 */
export const createOrderSchema = v.strictObject({
  templateVersionId: idSchema,
  replaces: v.optional(v.strictObject({ id: idSchema, version: versionSchema })),
  values: v.pipe(
    v.record(keySchema, slipValueSchema),
    v.check(values => Object.keys(values).length <= MAX_ELEMENTS + MAX_GROUPS, 'Too many values'),
  ),
  /** Digits only (`012345678`), stored as typed. Empty when the slip has none. */
  phone: v.pipe(v.string(), v.trim(), v.maxLength(30, 'At most 30 characters')),
  /** Cents: a new slip is in dollars (D59). `null` when empty. */
  amount: v.nullable(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(AMOUNT_MAX))),
  /**
   * Where `amount` came from (D56): `calculated` from the shop's prices (the server works it out
   * again: 409 `PRICES_CHANGED` when it differs), or `manual`, typed by the owner and kept as typed.
   */
  totalSource: v.optional(v.picklist(TOTAL_SOURCES), 'manual'),
})
export type CreateOrderInput = v.InferOutput<typeof createOrderSchema>

/** The shop’s saved slips, newest first. Search matches a slip code or the entered phone. */
export const orderListQuerySchema = v.object({
  ...pageQuerySchema,
  search: optionalParam(v.pipe(v.string(), v.trim(), v.maxLength(30))),
})
export type OrderListQuery = v.InferOutput<typeof orderListQuerySchema>

export interface TodaySlips {
  date: string
  count: number
  /** Charged amounts in minor units, grouped by the currency saved on the slip. */
  charges: { currency: SlipShop['currency'], amount: number }[]
}

/** An order in a list (Overview's latest orders). */
export interface OrderListItem {
  id: string
  /** The short code that names the slip (`K7M4Q`), unique in the shop. */
  code: string
  /** The shop's day, `YYYY-MM-DD`. */
  date: string
  /** The customer's name as saved with the order (D39), or `null`. */
  customerName: string | null
  /** The promised pickup day (D39), or `null`. */
  dueDate: string | null
  /** E.164, or `null`. */
  phone: string | null
  /** Minor units of `currency`, or `null` when the slip has no amount. */
  amount: number | null
  currency: SlipShop['currency']
  paid: boolean
  status: OrderStatus
  stage: OrderStage
  /** ISO 8601. */
  createdAt: string
}

/**
 * One order (`GET /api/shop/orders/:id`, and the answer to its create): everything its slip is drawn
 * from. The design is the version the order was made on, never a later one, so a reprint is always
 * the slip the customer was given.
 */
export interface OrderDetail extends OrderListItem {
  /** The shop's customer (D39), or `null` for a walk-in. */
  customerId: string | null
  /** The template it was made on: Cancel and copy starts the new order on it, at its latest version. */
  templateId: string
  templateVersionId: string
  templateVersionNumber: number
  templateName: string
  design: SlipDesign
  values: Record<string, number | string | boolean>
  /** The copy of the shop's details the slip draws (D33). */
  shop: SlipShop
  /** How its total was made (D56); `null` without a total, or saved before D56. */
  pricing: OrderPricing | null
  version: number
  paidAt: string | null
  /** When it was last marked ready; `null` before. */
  readyAt: string | null
  pickedUpAt: string | null
  cancelledAt: string | null
}

/** The shop's activated slip template (`GET /api/shop/slip-template`): the version New slip fills (D52). */
export interface OrderTemplate {
  templateId: string
  name: string
  versionId: string
  versionNumber: number
  design: SlipDesign
}
