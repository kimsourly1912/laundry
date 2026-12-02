import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as v from 'valibot'
import type { CreateOrderInput } from '#shared/contracts/orders'
import { createOrderSchema } from '#shared/contracts/orders'
import { createOrder, todaySlips } from '#server/features/orders'
import { savePrices } from '#server/features/prices'
import { orders } from '#server/features/orders/orders.schema'
import { shopPrices } from '#server/features/prices/prices.schema'
import { exchangeRate } from '#server/features/exchange-rate/exchange-rate.schema'
import type { ShopActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { newId } from '#server/utils/ids'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'
import { activateTestTemplate, COUNTER_FIELDS, createTestTemplate } from '#server/tests/support/slips'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'

// A slip's total from the shop's prices (D56), in dollars (D59): the server works it out again,
// refuses a stale calculated total, keeps a typed one, and keeps how the total was made and the
// platform's rate. Two shops apart.

let db: Db
const NOW = new Date('2026-11-18T03:30:00Z')

interface Shop {
  actor: ShopActor
  versionId: string
}

async function shop(name: string, fields = COUNTER_FIELDS): Promise<Shop> {
  const owner = await createOwner(db, { name })
  const actor: ShopActor = { userId: owner.userId, shopId: owner.shopId, role: 'owner', statements: [], requestId: 'req-1' }
  const design = svgTemplateDesign({ name, fields, appValues: [], svg: '<svg viewBox="0 0 800 560"></svg>' })
  const { versionId } = await createTestTemplate(db, owner.userId, { design })
  await activateTestTemplate(db, { shopId: owner.shopId, versionId })
  return { actor, versionId }
}

/** Shirt $2.00, pants $3.00, wash + iron $5.00 a slip. */
async function priced(target: Shop) {
  await savePrices(db, target.actor, { items: [{ key: 'shirt', amount: 200, version: null }, { key: 'pants', amount: 300, version: null }, { key: 'wash', amount: 500, version: null }] })
}

const input = (target: Shop, extra: Partial<CreateOrderInput> = {}): CreateOrderInput =>
  ({ templateVersionId: target.versionId, values: { shirt: 2, pants: 1, wash: true }, phone: '', amount: 1200, totalSource: 'calculated', ...extra })
const save = (target: Shop, extra: Partial<CreateOrderInput> = {}, key = newId()) => createOrder(db, target.actor, { input: input(target, extra), key, now: NOW })

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string }, message?: string }) =>
    error.statusCode ? `${error.statusCode} ${error.data?.code}` : `error: ${error.message}`)
}

const savedCount = async (target: Shop) => (await db.select().from(orders).where(eq(orders.shopId, target.actor.shopId))).length

beforeEach(async () => {
  db = await createTestDb()
})

describe('createOrder with the shop\'s prices', () => {
  it('saves a calculated total that matches, with its lines', async () => {
    const a = await shop('Shop A')
    await priced(a)
    const { order } = await save(a)
    expect(order).toMatchObject({ amount: 1200, currency: 'USD', shop: { currency: 'USD', exchangeRate: null } })
    expect(order.pricing).toEqual({
      source: 'calculated',
      calculated: 1200,
      lines: [
        { key: 'shirt', label: 'Shirt', unit: 'piece', quantity: 2, unitPrice: 200 },
        { key: 'pants', label: 'Pants', unit: 'piece', quantity: 1, unitPrice: 300 },
        { key: 'wash', label: 'Wash + iron', unit: 'flat', quantity: 1, unitPrice: 500 },
      ],
      unpriced: [],
      priceCurrency: 'USD',
      rate: null,
    })
  })

  it('409 PRICES_CHANGED when a calculated total no longer matches the prices; nothing is saved', async () => {
    const a = await shop('Shop A')
    await priced(a)
    expect(await refusal(save(a, { amount: 1100 }))).toBe('409 PRICES_CHANGED')
    expect(await savedCount(a)).toBe(0)
  })

  it('keeps a typed total as typed, with what the prices made beside it', async () => {
    const a = await shop('Shop A')
    await priced(a)
    const { order } = await save(a, { amount: 1000, totalSource: 'manual' })
    expect(order.amount).toBe(1000)
    expect(order.pricing).toMatchObject({ source: 'manual', calculated: 1200 })
  })

  it('a total is manual when the request doesn\'t say (an older app)', async () => {
    const a = await shop('Shop A')
    await priced(a)
    const { totalSource: _, ...older } = input(a, { amount: 500 })
    const parsed = v.parse(createOrderSchema, older)
    expect(parsed.totalSource).toBe('manual')
    const { order } = await createOrder(db, a.actor, { input: parsed, key: newId(), now: NOW })
    expect(order.pricing).toMatchObject({ source: 'manual', calculated: 1200 })
  })

  it('names entered items without a price and leaves them out', async () => {
    const a = await shop('Shop A')
    await savePrices(db, a.actor, { items: [{ key: 'shirt', amount: 200, version: null }] })
    const { order } = await save(a, { amount: 400 })
    expect(order.pricing).toMatchObject({ calculated: 400, unpriced: [{ key: 'pants', label: 'Pants' }, { key: 'wash', label: 'Wash + iron' }] })
  })

  it('uses only the actor\'s shop\'s prices: shop B\'s never price shop A\'s slip', async () => {
    const a = await shop('Shop A')
    const b = await shop('Shop B')
    await priced(b)
    // A has no prices: nothing to calculate, so a calculated total is empty.
    expect(await refusal(save(a))).toBe('409 PRICES_CHANGED')
    const { order } = await save(a, { amount: null })
    expect(order.pricing).toMatchObject({ source: 'calculated', calculated: null, lines: [] })
  })

  it('never prices with a riel price left from D56', async () => {
    const a = await shop('Shop A')
    await db.insert(shopPrices).values({ shopId: a.actor.shopId, key: 'shirt', unit: 'piece', amount: 2000, currency: 'KHR' })
    expect(await refusal(save(a, { amount: 4000 }))).toBe('409 PRICES_CHANGED')
    const { order } = await save(a, { amount: null })
    expect(order.pricing).toMatchObject({ calculated: null, unpriced: expect.arrayContaining([{ key: 'shirt', label: 'Shirt' }]) })
  })

  it('a retry replays the first slip even after the prices change', async () => {
    const a = await shop('Shop A')
    await priced(a)
    const key = newId()
    const first = await save(a, {}, key)
    await savePrices(db, a.actor, { items: [{ key: 'shirt', amount: 250, version: 1 }] })
    const again = await save(a, {}, key)
    expect([again.replayed, again.order.id, again.order.amount]).toEqual([true, first.order.id, 1200])
  })

  it('a slip without a total keeps no pricing', async () => {
    const a = await shop('Shop A', COUNTER_FIELDS.filter(field => field.type !== 'money'))
    await priced(a)
    const { order } = await save(a, { amount: null })
    expect(order.pricing).toBeNull()
  })

  it('keeps the platform\'s rate in the slip\'s copy and pricing (D59); a later change leaves the saved slip', async () => {
    const a = await shop('Shop A')
    await priced(a)
    await db.update(exchangeRate).set({ rate: 4100 })
    const { order } = await save(a)
    await db.update(exchangeRate).set({ rate: 4000 })
    const { order: again } = await save(a)
    expect([order.shop.exchangeRate, order.pricing?.rate, again.shop.exchangeRate]).toEqual([4100, 4100, 4000])
    expect((await todaySlips(db, a.actor, NOW)).charges).toEqual([{ currency: 'USD', amount: 2400 }])
  })

  it('refuses a slip currency in the request: every new slip is in dollars (D59)', async () => {
    const a = await shop('Shop A')
    expect(v.safeParse(createOrderSchema, { ...input(a), currency: 'KHR' }).success).toBe(false)
    expect(v.safeParse(createOrderSchema, { ...input(a), currency: 'USD' }).success).toBe(false)
  })
})
