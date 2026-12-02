import type { ShopProfile } from '#shared/contracts/shop-settings'
import type { Db } from '#server/utils/batch'
import { currentRate } from '#server/features/exchange-rate'
import { findShopCopy, findShopStatus } from './shops.repository'

/** The shops feature's public API (docs/server/architecture.md → Features). */
export { createShop, getShop, listShops, resetOwnerPassword, resumeShop, revokeOwnerSessions, suspendShop, updateShop } from './shops.service'
export { getSettings, updateSettings } from './shops.settings.service'

/** The shop's status for access checks (spec §5): `undefined` when the shop has no settings row. */
export async function shopStatus(db: Db, shopId: string): Promise<'active' | 'suspended' | undefined> {
  return (await findShopStatus(db, shopId))?.status
}

/**
 * The shop's details as an order copies them when it's saved (D33): in dollars, with the platform's
 * rate at that moment (D59). `undefined` for no such shop.
 */
export async function shopCopy(db: Db, shopId: string): Promise<ShopCopy | undefined> {
  const [row, exchangeRate] = await Promise.all([findShopCopy(db, shopId), currentRate(db)])
  return row && { ...row, currency: 'USD', exchangeRate }
}

/** The shop's profile (D56), its unused logo (D35), and the slip's money (D59), as a saved slip keeps them. */
export interface ShopCopy extends ShopProfile {
  logoImageId: string | null
  /** Every new slip is in dollars (D59). */
  currency: 'USD'
  /** The platform's riel per dollar when the slip is saved; `null`: none set. */
  exchangeRate: number | null
}
