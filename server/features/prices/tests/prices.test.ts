import { and, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { PRICE_MAX } from '#shared/contracts/prices'
import type { SavePricesInput } from '#shared/contracts/prices'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'
import { authorizeShop } from '#server/features/identity'
import type { ShopActor } from '#server/features/identity'
import { getPriceList, priceProgress, savePrices, shopPriceMap } from '#server/features/prices'
import { shopPrices } from '#server/features/prices/prices.schema'
import { auditEvents } from '#server/features/platform/platform.schema'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { addMember, createOwner, createTestUser } from '#server/tests/support/auth'
import { activateTestTemplate, createTestTemplate } from '#server/tests/support/slips'

// The shop's prices (D56): the owner prices what the active slip can price, two shops apart.

let db: Db
beforeEach(async () => {
  db = await createTestDb()
})

/** A slip with every kind of field: two catalog items, a custom count, a service, and unpriced ones. */
const FIELDS: SvgSlipField[] = [
  { key: 'name', label: 'Customer', type: 'text', required: false },
  { key: 'tel', label: 'Phone', type: 'phone', required: false },
  { key: 'wash_kg', label: 'Wash & fold', type: 'weight', required: false, catalogKey: 'wash_kg' },
  { key: 'shirt_count', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
  { key: 'rug', label: 'Rug', type: 'whole_number', required: false },
  { key: 'express', label: 'Express', type: 'checkbox', required: false, catalogKey: 'express' },
  { key: 'total', label: 'Total', type: 'money', required: false },
]

const design = (fields: SvgSlipField[]) => svgTemplateDesign({ name: 'Slip', fields, appValues: [], svg: '<svg viewBox="0 0 800 560"></svg>' })

async function shopWithSlip(name: string, fields = FIELDS) {
  const owner = await createOwner(db, { name })
  const { versionId } = await createTestTemplate(db, owner.userId, { design: design(fields) })
  await activateTestTemplate(db, { shopId: owner.shopId, versionId })
  const actor = await authorizeShop({ db, user: { id: owner.userId, role: 'user' }, permissions: { price: ['write'] } })
  return { ...owner, actor }
}

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string }, message?: string }) =>
    error.statusCode ? `${error.statusCode} ${error.data?.code}` : `error: ${error.message}`)
}

const amounts = async (actor: ShopActor) => Object.fromEntries((await getPriceList(db, actor)).items.map(item => [item.key, item.amount]))
const priceAudit = (actor: ShopActor) => db.select().from(auditEvents).where(and(eq(auditEvents.shopId, actor.shopId), eq(auditEvents.action, 'price.set')))
const first = (items: Record<string, number>): SavePricesInput => ({ items: Object.entries(items).map(([key, amount]) => ({ key, amount, version: null })) })

describe('getPriceList', () => {
  it('lists what the active slip can price, in fill order, by catalog key, none priced yet', async () => {
    const { actor } = await shopWithSlip('Shop A')
    expect(await getPriceList(db, actor)).toEqual({
      items: [
        { key: 'wash_kg', label: 'Wash & fold', unit: 'kg', amount: null, version: null },
        { key: 'shirt', label: 'Shirt', unit: 'piece', amount: null, version: null },
        { key: 'rug', label: 'Rug', unit: 'piece', amount: null, version: null },
        { key: 'express', label: 'Express', unit: 'flat', amount: null, version: null },
      ],
    })
  })

  it('is empty before the platform activates a slip', async () => {
    const owner = await createOwner(db)
    const actor = await authorizeShop({ db, user: { id: owner.userId, role: 'user' }, permissions: { price: ['read'] } })
    expect(await getPriceList(db, actor)).toEqual({ items: [] })
  })
})

describe('savePrices', () => {
  it('saves first prices in one write, audits them in the shop\'s history; the other shop stays unpriced', async () => {
    const a = await shopWithSlip('Shop A')
    const b = await shopWithSlip('Shop B')
    const saved = await savePrices(db, a.actor, first({ wash_kg: 1500, shirt: 2000 }))
    expect(saved.items.filter(item => item.amount !== null)).toEqual([
      { key: 'wash_kg', label: 'Wash & fold', unit: 'kg', amount: 1500, version: 1 },
      { key: 'shirt', label: 'Shirt', unit: 'piece', amount: 2000, version: 1 },
    ])
    expect(await amounts(b.actor)).toEqual({ wash_kg: null, shirt: null, rug: null, express: null })
    expect(await priceAudit(a.actor)).toMatchObject([{ actorUserId: a.userId, targetId: a.shopId, data: { currency: 'USD', items: [{ key: 'wash_kg', from: null, to: 1500 }, { key: 'shirt', from: null, to: 2000 }] } }])
    expect(await priceAudit(b.actor)).toEqual([])
  })

  it('changes and clears prices at the version read', async () => {
    const { actor } = await shopWithSlip('Shop A')
    await savePrices(db, actor, first({ shirt: 2000, express: 5000 }))
    await savePrices(db, actor, { items: [{ key: 'shirt', amount: 2500, version: 1 }, { key: 'express', amount: null, version: 1 }] })
    expect(await amounts(actor)).toMatchObject({ shirt: 2500, express: null })
    expect((await getPriceList(db, actor)).items.find(item => item.key === 'express')?.version).toBe(2)
  })

  it('409 VERSION_CONFLICT on a stale version, and the batch saves none of its rows', async () => {
    const { actor } = await shopWithSlip('Shop A')
    await savePrices(db, actor, first({ shirt: 2000 }))
    await savePrices(db, actor, { items: [{ key: 'shirt', amount: 2100, version: 1 }] })
    expect(await refusal(savePrices(db, actor, { items: [{ key: 'rug', amount: 9000, version: null }, { key: 'shirt', amount: 3000, version: 1 }] }))).toBe('409 VERSION_CONFLICT')
    expect(await amounts(actor)).toMatchObject({ shirt: 2100, rug: null })
  })

  it('two first prices for one item at once: one wins, the other 409, one audit row', async () => {
    const { actor } = await shopWithSlip('Shop A')
    const results = await Promise.all([refusal(savePrices(db, actor, first({ shirt: 1000 }))), refusal(savePrices(db, actor, first({ shirt: 2000 })))])
    expect(results.sort()).toEqual(['409 VERSION_CONFLICT', 'allowed'])
    expect(await priceAudit(actor)).toHaveLength(1)
  })

  it('422 for a price over $100.00; the limit itself saves', async () => {
    const { actor } = await shopWithSlip('Shop A')
    expect(await refusal(savePrices(db, actor, first({ shirt: PRICE_MAX + 1 })))).toBe('422 VALIDATION_FAILED')
    expect(await amounts(actor)).toMatchObject({ shirt: null })
    await savePrices(db, actor, first({ shirt: PRICE_MAX }))
    expect((await amounts(actor)).shirt).toBe(PRICE_MAX)
  })

  it('404 for a key the active slip doesn\'t price: text, total, or another slip\'s item', async () => {
    const { actor } = await shopWithSlip('Shop A')
    for (const key of ['name', 'total', 'trousers']) expect(await refusal(savePrices(db, actor, first({ [key]: 100 })))).toBe('404 NOT_FOUND')
  })

  it('never touches another shop\'s price: shop B saving a key shop A priced makes B\'s own row', async () => {
    const a = await shopWithSlip('Shop A')
    const b = await shopWithSlip('Shop B')
    await savePrices(db, a.actor, first({ shirt: 2000 }))
    // B sends A's version: B has no row, so its version is null: stale for B.
    expect(await refusal(savePrices(db, b.actor, { items: [{ key: 'shirt', amount: 1, version: 1 }] }))).toBe('409 VERSION_CONFLICT')
    await savePrices(db, b.actor, first({ shirt: 1800 }))
    expect([(await amounts(a.actor)).shirt, (await amounts(b.actor)).shirt]).toEqual([2000, 1800])
    // Both at version 1: A's change is A's alone.
    await savePrices(db, a.actor, { items: [{ key: 'shirt', amount: 2200, version: 1 }] })
    expect([(await amounts(a.actor)).shirt, (await amounts(b.actor)).shirt]).toEqual([2200, 1800])
  })

  it('a catalog item\'s price carries to another template; a custom field\'s does too while its key stays', async () => {
    const a = await shopWithSlip('Shop A')
    await savePrices(db, a.actor, first({ shirt: 2000, rug: 9000 }))
    const other: SvgSlipField[] = [
      { key: 'shirts', label: 'Shirts', type: 'whole_number', required: false, catalogKey: 'shirt' },
      { key: 'rug', label: 'Carpet', type: 'whole_number', required: false },
    ]
    const { versionId } = await createTestTemplate(db, a.userId, { design: design(other) })
    await activateTestTemplate(db, { shopId: a.shopId, versionId })
    expect((await getPriceList(db, a.actor)).items).toEqual([
      { key: 'shirt', label: 'Shirts', unit: 'piece', amount: 2000, version: 1 },
      { key: 'rug', label: 'Carpet', unit: 'piece', amount: 9000, version: 1 },
    ])
  })

  it('a riel price left from D56 is never read as cents: unset until typed again, then saved in dollars (D59)', async () => {
    const { actor, shopId } = await shopWithSlip('Shop A')
    await db.insert(shopPrices).values({ shopId, key: 'shirt', unit: 'piece', amount: 2000, currency: 'KHR' })
    expect((await amounts(actor)).shirt).toBeNull()
    expect((await shopPriceMap(db, shopId)).has('shirt')).toBe(false)
    await savePrices(db, actor, { items: [{ key: 'shirt', amount: 50, version: 1 }] })
    expect((await amounts(actor)).shirt).toBe(50)
    expect(await db.select({ currency: shopPrices.currency }).from(shopPrices).where(eq(shopPrices.shopId, shopId))).toEqual([{ currency: 'USD' }])
  })

  it('staff can read prices, never set them (403)', async () => {
    const { shopId } = await shopWithSlip('Shop A')
    const staff = await createTestUser(db)
    await addMember(db, shopId, staff.userId, 'staff')
    const reader = await authorizeShop({ db, user: { id: staff.userId, role: 'user' }, permissions: { price: ['read'] } })
    expect((await getPriceList(db, reader)).items).toHaveLength(4)
    expect(await refusal(authorizeShop({ db, user: { id: staff.userId, role: 'user' }, permissions: { price: ['write'] } }))).toBe('403 FORBIDDEN')
  })
})

describe('priceProgress (the platform\'s view)', () => {
  it('counts the active slip\'s items and those priced, never amounts', async () => {
    const a = await shopWithSlip('Shop A')
    await savePrices(db, a.actor, first({ shirt: 2000, express: 5000 }))
    expect(await priceProgress(db, a.shopId)).toEqual({ needed: 4, set: 2 })
    const b = await shopWithSlip('Shop B')
    expect(await priceProgress(db, b.shopId)).toEqual({ needed: 4, set: 0 })
  })

  it('404 for an unknown shop', async () => {
    expect(await refusal(priceProgress(db, '01900000-0000-7000-8000-000000000000'))).toBe('404 NOT_FOUND')
  })
})
