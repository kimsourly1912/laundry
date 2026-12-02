import * as v from 'valibot'
import { versionSchema } from './common'

/**
 * The exchange rate (D59): one for every shop, set by the platform. Prices and slips are in dollars;
 * the rate only works out a total's riel figure (New slip, the slip's `total_khr`, Telegram, Today).
 * Each slip keeps the rate it was saved with, so a later change never changes an old slip.
 */

/** Whole riel per dollar: a counter's posted rate is around 4,000. */
export const EXCHANGE_RATE_MIN = 1000
export const EXCHANGE_RATE_MAX = 10000

export const exchangeRateSchema = v.pipe(
  v.number(),
  v.integer('Whole riel'),
  v.minValue(EXCHANGE_RATE_MIN, `From ${EXCHANGE_RATE_MIN}`),
  v.maxValue(EXCHANGE_RATE_MAX, `Up to ${EXCHANGE_RATE_MAX}`),
)

/** `PUT /api/platform/exchange-rate`: the rate, or `null` for none, at the version read. */
export const updateExchangeRateSchema = v.strictObject({
  version: versionSchema,
  rate: v.nullable(exchangeRateSchema),
})
export type UpdateExchangeRateInput = v.InferOutput<typeof updateExchangeRateSchema>

/** `GET /api/platform/exchange-rate` and the answer to its change. */
export interface ExchangeRate {
  /** Whole riel per dollar; `null`: none set, so no riel figure anywhere. */
  rate: number | null
  version: number
}
