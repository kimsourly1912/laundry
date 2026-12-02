import { and, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { updateShopSettingsSchema } from '#shared/contracts/shop-settings'
import type { UpdateShopSettingsInput } from '#shared/contracts/shop-settings'
import { authorizeShop } from '#server/features/identity'
import type { ShopActor } from '#server/features/identity'
import { getSettings, shopCopy, updateSettings } from '#server/features/shops'
import { auditEvents } from '#server/features/platform/platform.schema'
import { exchangeRate } from '#server/features/exchange-rate/exchange-rate.schema'
import { organization } from '#server/db/tables'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { addMember, createOwner, createTestUser } from '#server/tests/support/auth'

// The shop's profile (D56): its owner reads and keeps it, two shops apart. The platform fills it
// during setup: shops.platform.test.ts → updateShop.

let db: Db
beforeEach(async () => {
  db = await createTestDb()
})

const actorOf = (userId: string, shop: ('read' | 'update')[] = ['read']) => authorizeShop({ db, user: { id: userId, role: 'user' }, permissions: { shop } })

async function twoOwners() {
  const a = await createOwner(db, { name: 'Shop A' })
  const b = await createOwner(db, { name: 'Shop B' })
  return { a: await actorOf(a.userId, ['update']), b: await actorOf(b.userId, ['update']) }
}

const profile = (change: Partial<UpdateShopSettingsInput> = {}): UpdateShopSettingsInput =>
  ({ version: 1, name: 'Shop A', phone: '012345678', phone2: '098765432', address: 'St 271', contact: '@shopa', note: 'Kept 30 days', ...change })

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string }, message?: string }) =>
    error.statusCode ? `${error.statusCode} ${error.data?.code}` : `error: ${error.message}`)
}

const auditOf = (actor: ShopActor) => db.select().from(auditEvents).where(and(eq(auditEvents.shopId, actor.shopId), eq(auditEvents.action, 'shop.update')))

describe('getSettings', () => {
  it('reads the actor\'s own shop, with its defaults', async () => {
    const { a, b } = await twoOwners()
    expect(await getSettings(db, a)).toEqual({ name: 'Shop A', phone: null, phone2: null, address: null, contact: null, note: null, exchangeRate: null, version: 1 })
    expect((await getSettings(db, b)).name).toBe('Shop B')
  })

  it('carries the platform\'s exchange rate, the same for every shop (D59)', async () => {
    const { a, b } = await twoOwners()
    await db.update(exchangeRate).set({ rate: 4100 })
    expect([(await getSettings(db, a)).exchangeRate, (await getSettings(db, b)).exchangeRate]).toEqual([4100, 4100])
  })
})

describe('updateSettings (the owner keeps the profile, D56)', () => {
  it('saves every field at the version read and audits in the shop\'s own history; the other shop stays', async () => {
    const { a, b } = await twoOwners()
    const saved = await updateSettings(db, a, profile({ name: 'Shop A Riverside' }))
    expect(saved).toEqual({ ...profile({ name: 'Shop A Riverside' }), exchangeRate: null, version: 2 })
    // The shop's one name is the organization's: the platform's list shows it too.
    expect((await db.select({ name: organization.name }).from(organization).where(eq(organization.id, a.shopId)))[0]?.name).toBe('Shop A Riverside')
    expect(await getSettings(db, b)).toMatchObject({ name: 'Shop B', phone: null, note: null, version: 1 })
    expect(await auditOf(a)).toMatchObject([{ shopId: a.shopId, actorUserId: a.userId, targetType: 'shop', targetId: a.shopId, data: { fields: ['name', 'phone', 'phone2', 'address', 'contact', 'note'] } }])
    expect(await auditOf(b)).toEqual([])
  })

  it('clears a field with null; the audit names only what changed', async () => {
    const { a } = await twoOwners()
    await updateSettings(db, a, profile())
    expect(await updateSettings(db, a, profile({ version: 2, phone2: null }))).toMatchObject({ phone2: null, version: 3 })
    expect((await auditOf(a)).at(-1)?.data).toEqual({ fields: ['phone2'] })
  })

  it('409 VERSION_CONFLICT on a stale version: nothing saved, not even the name', async () => {
    const { a } = await twoOwners()
    await updateSettings(db, a, profile())
    expect(await refusal(updateSettings(db, a, profile({ version: 1, name: 'Other', note: 'Other' })))).toBe('409 VERSION_CONFLICT')
    expect(await getSettings(db, a)).toMatchObject({ name: 'Shop A', note: 'Kept 30 days', version: 2 })
    expect(await auditOf(a)).toHaveLength(1)
  })

  it('two saves of one version at once: one wins, the other 409, one audit row', async () => {
    const { a } = await twoOwners()
    const results = await Promise.all([refusal(updateSettings(db, a, profile({ note: 'One' }))), refusal(updateSettings(db, a, profile({ note: 'Two' })))])
    expect(results.sort()).toEqual(['409 VERSION_CONFLICT', 'allowed'])
    expect(await auditOf(a)).toHaveLength(1)
  })

  it('saves only the actor\'s shop: shop B\'s version never moves shop A', async () => {
    const { a, b } = await twoOwners()
    await updateSettings(db, b, profile({ name: 'Shop B', note: 'B' }))
    // A's owner sends the version B is now on: A is still at 1, so it's stale for A.
    expect(await refusal(updateSettings(db, a, profile({ version: 2 })))).toBe('409 VERSION_CONFLICT')
    expect(await getSettings(db, a)).toMatchObject({ note: null, version: 1 })
  })

  it('staff can read the profile, never change it (403)', async () => {
    const { a } = await twoOwners()
    const staff = await createTestUser(db)
    await addMember(db, a.shopId, staff.userId, 'staff')
    expect((await getSettings(db, await actorOf(staff.userId))).name).toBe('Shop A')
    expect(await refusal(actorOf(staff.userId, ['update']))).toBe('403 FORBIDDEN')
  })

  it('a slip\'s copy carries the profile (D33), in dollars at the platform\'s rate of the moment (D59)', async () => {
    const { a } = await twoOwners()
    await updateSettings(db, a, profile())
    await db.update(exchangeRate).set({ rate: 4100 })
    const copy = await shopCopy(db, a.shopId)
    expect(copy).toEqual({ name: 'Shop A', phone: '012345678', phone2: '098765432', address: 'St 271', contact: '@shopa', note: 'Kept 30 days', currency: 'USD', exchangeRate: 4100, logoImageId: null })
  })

  it('refuses a currency or a rate from the owner: the contract has neither (D59)', () => {
    for (const extra of [{ currency: 'KHR' }, { exchangeRate: 4100 }]) {
      expect(v.safeParse(updateShopSettingsSchema, { ...profile(), ...extra }).success).toBe(false)
    }
  })
})
