import { PRICE_MAX } from '#shared/contracts/prices'
import type { PriceItem, PriceList, PriceProgress, SavePricesInput } from '#shared/contracts/prices'
import { pricedItems } from '#shared/slip/pricing'
import type { PricedItem } from '#shared/slip/pricing'
import type { Db, Statement } from '#server/utils/batch'
import { requireOneChange, runBatch } from '#server/utils/batch'
import { apiError, notFound } from '#server/utils/errors'
import { auditStatement } from '#server/features/platform'
import { shopStatus } from '#server/features/shops'
import { activeSlipFields } from '#server/features/templates'
import type { ShopActor } from '#server/features/identity'
import { priceItemNotFound, pricesChanged } from './prices.errors'
import * as repo from './prices.repository'
import type { PriceRow } from './prices.repository'

/**
 * The shop's prices (D56): the owner prices each item the active slip can price, in dollars (D59).
 * The shop is the actor's; the platform sees progress only.
 */

interface ShopPricing {
  items: PricedItem[]
  rows: Map<string, PriceRow>
}

async function loadPricing(db: Db, shopId: string): Promise<ShopPricing> {
  const [status, fields, rows] = await Promise.all([shopStatus(db, shopId), activeSlipFields(db, shopId), repo.listPrices(db, shopId)])
  if (!status) throw notFound('The shop')
  return { items: pricedItems(fields ?? []), rows: new Map(rows.map(row => [row.key, row])) }
}

/** A price counts only in dollars (D59): a riel price left from D56 is never read as cents. */
function amountOf(row: PriceRow | undefined): number | null {
  return row && row.currency === 'USD' ? row.amount : null
}

function toPriceList(pricing: ShopPricing): PriceList {
  const { items, rows } = pricing
  return {
    items: items.map(({ key, label, unit }): PriceItem => {
      const row = rows.get(key)
      return { key, label, unit, amount: amountOf(row), version: row?.version ?? null }
    }),
  }
}

/** The active slip's items with their prices, in fill order; none before a slip is activated. */
export async function getPriceList(db: Db, actor: ShopActor): Promise<PriceList> {
  return toPriceList(await loadPricing(db, actor.shopId))
}

/**
 * Saves the changed prices in one write, each at the version read: a first price (`version: null`)
 * that another save beat, or a stale version, is 409 and saves nothing. A key the active slip doesn't
 * price is 404. Audited as `price.set` in the shop's history with each old and new amount.
 */
export async function savePrices(db: Db, actor: ShopActor, input: SavePricesInput, now = new Date()): Promise<PriceList> {
  const { shopId, userId, requestId } = actor
  const pricing = await loadPricing(db, shopId)
  const { rows } = pricing
  const itemsByKey = new Map(pricing.items.map(item => [item.key, item]))
  const statements: Statement[] = []
  const changes: { key: string, from: number | null, to: number | null }[] = []
  for (const { key, amount, version } of input.items) {
    const item = itemsByKey.get(key)
    if (!item) throw priceItemNotFound()
    if (amount !== null && amount > PRICE_MAX) throw apiError(422, 'VALIDATION_FAILED', 'That price is too high.')
    const row = rows.get(key)
    if ((row?.version ?? null) !== version) throw pricesChanged()
    const write = { shopId, key, unit: item.unit, amount, now }
    statements.push(version === null ? repo.insertPriceStatement(db, write) : repo.updatePriceAtVersion(db, { ...write, version }), requireOneChange(db))
    changes.push({ key, from: amountOf(row), to: amount })
  }
  await runBatch(db, [
    ...statements,
    auditStatement(db, { userId, shopId, requestId }, { action: 'price.set', targetType: 'shop', targetId: shopId, data: { currency: 'USD', items: changes } }, now),
  ], pricesChanged)
  return getPriceList(db, actor)
}

/** The shop's prices in cents by item key (D56, D59): what a slip's total is worked out from. A cleared one is left out. */
export async function shopPriceMap(db: Db, shopId: string): Promise<Map<string, number>> {
  const rows = await repo.listPrices(db, shopId)
  return new Map(rows.flatMap((row) => {
    const amount = amountOf(row)
    return amount === null ? [] : [[row.key, amount] as const]
  }))
}

/** The platform's view of a shop's prices (D56): how many of the active slip's items have one, never amounts. */
export async function priceProgress(db: Db, shopId: string): Promise<PriceProgress> {
  const { items } = toPriceList(await loadPricing(db, shopId))
  return { needed: items.length, set: items.filter(item => item.amount !== null).length }
}
