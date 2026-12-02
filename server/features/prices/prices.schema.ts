import { sql } from 'drizzle-orm'
import { check, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { inList, nowMs, shopId, timestamp } from '#server/db/columns'
import { CURRENCIES } from '#shared/contracts/shop-settings'
import { PRICE_UNITS } from '#shared/contracts/prices'

/**
 * The shop's prices (D56, docs/server/data-model.md → shop_prices): one row per priced item,
 * keyed by the item's catalog key (or a custom field's key), so a price outlives the template it was
 * first set on. Never deleted: a cleared price keeps its row with no amount. Prices are in dollars
 * (D59): `currency` is always `USD`, and migration `0015` cleared the riel ones.
 */
export const shopPrices = sqliteTable('shop_prices', {
  shopId: shopId(),
  key: text().notNull(),
  unit: text({ enum: PRICE_UNITS }).notNull(),
  /** Cents; `null` once cleared. */
  amount: integer(),
  currency: text({ enum: CURRENCIES }).notNull(),
  version: integer().notNull().default(1),
  createdAt: timestamp().notNull().default(nowMs),
  updatedAt: timestamp().notNull().default(nowMs),
}, table => [
  primaryKey({ columns: [table.shopId, table.key] }),
  check('shop_prices_unit_check', sql`${table.unit} in (${inList(PRICE_UNITS)})`),
  check('shop_prices_currency_check', sql`${table.currency} in (${inList(CURRENCIES)})`),
  check('shop_prices_amount_check', sql`${table.amount} is null or ${table.amount} >= 0`),
])
