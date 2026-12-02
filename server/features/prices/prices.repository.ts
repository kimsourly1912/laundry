import { and, eq, sql } from 'drizzle-orm'
import type { PriceUnit } from '#shared/contracts/prices'
import type { Currency } from '#shared/contracts/shop-settings'
import type { Db, Statement } from '#server/utils/batch'
import { shopPrices } from './prices.schema'

/**
 * The shop's prices (data-model → shop_prices). Shop-owned: every function takes the shop's id and
 * filters by it, so another shop's price is never found or changed.
 */

// --- Reads ---

export interface PriceRow {
  key: string
  unit: PriceUnit
  amount: number | null
  currency: Currency
  version: number
}

/** Every price the shop has set, for any template (at most one per item key). */
export function listPrices(db: Db, shopId: string): Promise<PriceRow[]> {
  return db.select({ key: shopPrices.key, unit: shopPrices.unit, amount: shopPrices.amount, currency: shopPrices.currency, version: shopPrices.version })
    .from(shopPrices).where(eq(shopPrices.shopId, shopId))
}

// --- Write statements ---

export interface PriceWrite {
  shopId: string
  key: string
  unit: PriceUnit
  amount: number | null
  currency: Currency
  now: Date
}

/**
 * The item's first price. Does nothing when the item already has a row (another save got there
 * first): follow it with `requireOneChange`.
 */
export function insertPriceStatement(db: Db, price: PriceWrite): Statement {
  const { shopId, key, unit, amount, currency, now } = price
  return db.insert(shopPrices).values({ shopId, key, unit, amount, currency, version: 1, createdAt: now, updatedAt: now }).onConflictDoNothing()
}

/** A new amount (and the shop's currency) only while the price is still at `version`: follow it with `requireOneChange`. */
export function updatePriceAtVersion(db: Db, price: PriceWrite & { version: number }): Statement {
  const { shopId, key, unit, amount, currency, now, version } = price
  return db.update(shopPrices)
    .set({ unit, amount, currency, version: sql`${shopPrices.version} + 1`, updatedAt: now })
    .where(and(eq(shopPrices.shopId, shopId), eq(shopPrices.key, key), eq(shopPrices.version, version)))
}
