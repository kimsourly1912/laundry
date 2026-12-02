import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMs, timestamp } from '#server/db/columns'

/**
 * The platform's exchange rate (D59, docs/server/data-model.md → exchange_rate): one row for every
 * shop, made by its migration. Not shop-owned: the platform sets it, every shop reads it, and each
 * saved slip keeps a copy (D33), so a change never changes an old slip.
 */
export const exchangeRate = sqliteTable('exchange_rate', {
  /** Always `platform`: the table holds one row. */
  id: text().primaryKey(),
  /** Whole riel per dollar; `null`: none set. */
  rate: integer(),
  version: integer().notNull().default(1),
  updatedAt: timestamp().notNull().default(nowMs),
}, table => [
  check('exchange_rate_one_row_check', sql`${table.id} = 'platform'`),
  check('exchange_rate_rate_check', sql`${table.rate} is null or ${table.rate} between 1000 and 10000`),
])
