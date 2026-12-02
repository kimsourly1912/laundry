import type { ShopProfile } from '#shared/contracts/shop-settings'
import type { Db } from '#server/utils/batch'
import { findShopCopy, findShopStatus } from './shops.repository'

/** The shops feature's public API (docs/server/architecture.md → Features). */
export { createShop, getShop, listShops, resetOwnerPassword, resumeShop, revokeOwnerSessions, suspendShop, updateShop } from './shops.service'
export { getSettings, updateSettings } from './shops.settings.service'

/** The shop's status for access checks (spec §5): `undefined` when the shop has no settings row. */
export async function shopStatus(db: Db, shopId: string): Promise<'active' | 'suspended' | undefined> {
  return (await findShopStatus(db, shopId))?.status
}

/** The shop's details as an order copies them when it's saved (D33). `undefined` for no such shop. */
export function shopCopy(db: Db, shopId: string): Promise<ShopCopy | undefined> {
  return findShopCopy(db, shopId)
}

/** The shop's profile (D56) and its unused logo (D35), as a saved slip keeps them. */
export interface ShopCopy extends ShopProfile {
  logoImageId: string | null
}
