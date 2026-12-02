import type { ShopProfile, ShopSettings, UpdateShopSettingsInput } from '#shared/contracts/shop-settings'
import { SHOP_PROFILE_FIELDS } from '#shared/contracts/shop-settings'
import type { Db, Statement } from '#server/utils/batch'
import { requireOneChange, runBatch } from '#server/utils/batch'
import { auditStatement } from '#server/features/platform'
import { renameShopStatement } from '#server/features/identity'
import type { ShopActor } from '#server/features/identity'
import { currentRate } from '#server/features/exchange-rate'
import { shopChanged, shopNotFound } from './shops.errors'
import * as repo from './shops.repository'

/**
 * The shop's profile (D56): what its slips print through the profile placeholders. The owner reads
 * and keeps it; the platform can fill it during setup (`updateShop`). The shop is the actor's. With
 * it, the platform's exchange rate (D59), which the counter works out riel figures at.
 */
export async function getSettings(db: Db, actor: ShopActor): Promise<ShopSettings> {
  const [row, exchangeRate] = await Promise.all([repo.findSettings(db, actor.shopId), currentRate(db)])
  if (!row) throw shopNotFound()
  return { ...row, exchangeRate }
}

interface ProfileSave {
  shopId: string
  before: ShopProfile
  input: UpdateShopSettingsInput
  now: Date
}

/**
 * The statements that save a profile at the version read, and which fields changed (for the audit
 * row). The guard follows the versioned update, so a stale version aborts the rename too.
 */
export function profileSaveStatements(db: Db, save: ProfileSave): { statements: Statement[], changed: (keyof ShopProfile)[] } {
  const { shopId, before, input, now } = save
  const { version, name, phone, phone2, address, contact, note } = input
  const fields = { phone, phone2, address, contact, note }
  return {
    statements: [
      repo.updateSettingsAtVersion(db, { shopId, version, now, fields }),
      requireOneChange(db),
      renameShopStatement(db, shopId, name),
    ],
    changed: SHOP_PROFILE_FIELDS.filter(field => before[field] !== input[field]),
  }
}

/**
 * The owner saves the shop's profile at the version they read (409 `VERSION_CONFLICT` when stale).
 * Audited in the shop's own history with the fields that changed. Old slips keep their copy (D33).
 */
export async function updateSettings(db: Db, actor: ShopActor, input: UpdateShopSettingsInput, now = new Date()): Promise<ShopSettings> {
  const { shopId, userId, requestId } = actor
  const before = await getSettings(db, actor)
  const { statements, changed } = profileSaveStatements(db, { shopId, before, input, now })
  await runBatch(db, [
    ...statements,
    auditStatement(db, { userId, shopId, requestId }, { action: 'shop.update', targetType: 'shop', targetId: shopId, data: { fields: changed } }, now),
  ], shopChanged)
  return getSettings(db, actor)
}
