import { and, eq, sql } from 'drizzle-orm'
import type { ExchangeRate } from '#shared/contracts/exchange-rate'
import type { Db, Statement } from '#server/utils/batch'
import { firstRow } from '#server/utils/query'
import { exchangeRate } from './exchange-rate.schema'

/** The one row's id (its migration makes it). */
const ROW_ID = 'platform'

/** The platform's rate and its version; `undefined` only if the migration's row is missing. */
export function findRate(db: Db): Promise<ExchangeRate | undefined> {
  return firstRow(db.select({ rate: exchangeRate.rate, version: exchangeRate.version }).from(exchangeRate).where(eq(exchangeRate.id, ROW_ID)))
}

interface RateChange {
  rate: number | null
  version: number
  now: Date
}

/** The new rate only while the row is still at `version`: follow it with `requireOneChange`. */
export function updateRateAtVersion(db: Db, change: RateChange): Statement {
  const { rate, version, now } = change
  return db.update(exchangeRate)
    .set({ rate, version: sql`${exchangeRate.version} + 1`, updatedAt: now })
    .where(and(eq(exchangeRate.id, ROW_ID), eq(exchangeRate.version, version)))
}
