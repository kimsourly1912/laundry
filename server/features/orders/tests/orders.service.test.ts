import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateOrderInput } from '#shared/contracts/orders'
import { createOrder, getOrder, listOrders } from '#server/features/orders'
import { shopSlipTemplate } from '#server/features/templates'
import { slipTemplateActivations } from '#server/features/templates/templates.schema'
import { orders } from '#server/features/orders/orders.schema'
import { shopSettings } from '#server/features/shops/shops.schema'
import { exchangeRate } from '#server/features/exchange-rate/exchange-rate.schema'
import { auditEvents, idempotencyKeys } from '#server/features/platform/platform.schema'
import type { ShopActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { newId } from '#server/utils/ids'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'
import { activateTestTemplate, counterDesign, createTestTemplate, publishTestVersion } from '#server/tests/support/slips'

// The real code generator, except where a test makes it hand out a code that is already taken.
const real = vi.hoisted(() => ({ newCode: (): string => '' }))
const newCode = vi.hoisted(() => vi.fn<() => string>())
vi.mock('#server/features/orders/orders.rules', async (original) => {
  const rules = await original<typeof import('#server/features/orders/orders.rules')>()
  real.newCode = rules.newOrderCode
  return { ...rules, newOrderCode: () => newCode() }
})

const CODE = /^[2-9A-HJKMNP-RT-Z]{5}$/

// Saving a filled slip (plan §3): the server codes it, dates it, pins the shop's activated
// version and checks every value; a double tap or a retry makes one slip.

let db: Db
let owner: { shopId: string, userId: string }
let actor: ShopActor
let template: { templateId: string, versionId: string }

const NOW = new Date('2026-11-18T03:30:00Z') // 10:30 in Phnom Penh

async function setUp() {
  db = await createTestDb()
  owner = await createOwner(db, { name: 'Linda Laundry' })
  await db.update(shopSettings).set({ phone: '012345678' }).where(eq(shopSettings.shopId, owner.shopId))
  actor = { userId: owner.userId, shopId: owner.shopId, role: 'owner', statements: [], requestId: 'req-1' }
  template = await createTestTemplate(db, owner.userId, { name: 'Linda slip' })
  await activateTestTemplate(db, { shopId: owner.shopId, versionId: template.versionId })
}

beforeEach(async () => {
  await setUp()
  newCode.mockReset()
  newCode.mockImplementation(() => real.newCode())
})

function input(extra: Partial<CreateOrderInput> = {}): CreateOrderInput {
  return { templateVersionId: template.versionId, values: { name: 'Dara', shirt: 2, pants: 1, wash: true }, phone: '012345678', amount: 7000, totalSource: 'manual', ...extra }
}

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string, fieldErrors?: unknown }, message?: string }) =>
    error.statusCode ? `${error.statusCode} ${error.data?.code}` : `error: ${error.message}`)
}

const create = (extra: Partial<CreateOrderInput> = {}, key: string = newId()) => createOrder(db, actor, { input: input(extra), key, now: NOW })

/** Publishes version 2 and moves the shop to it (D52), as the platform does. */
async function moveToVersion2(design = counterDesign()) {
  const { versionId } = await publishTestVersion(db, { ...template, userId: owner.userId, number: 2, design })
  await activateTestTemplate(db, { shopId: owner.shopId, versionId })
  return versionId
}

describe('createOrder', () => {
  it('codes, dates and pins the order; stores only the version\'s values; copies the shop', async () => {
    const { order, replayed } = await create()
    expect(replayed).toBe(false)
    expect(order).toMatchObject({
      code: expect.stringMatching(CODE),
      date: '2026-11-18',
      templateVersionId: template.versionId,
      templateVersionNumber: 1,
      templateName: 'Linda slip',
      values: { name: 'Dara', shirt: 2, pants: 1, wash: true },
      phone: '012345678',
      amount: 7000,
      currency: 'USD',
      customerId: null,
      customerName: null,
      dueDate: null,
      paid: false,
      paidAt: null,
      status: 'open',
      version: 1,
      shop: { name: 'Linda Laundry', phone: '012345678', address: null, logoImageId: null, currency: 'USD', exchangeRate: null },
    })
    expect(order.design).toEqual(counterDesign())
    expect((await create()).order.code).not.toBe(order.code)
    const audit = await db.select().from(auditEvents).where(eq(auditEvents.targetId, order.id))
    expect(audit).toMatchObject([{ action: 'order.create', shopId: owner.shopId, actorUserId: owner.userId, requestId: 'req-1' }])
  })

  it('leaves out empty text and unticked boxes; an empty phone is none', async () => {
    const { order } = await create({ values: { shirt: 1, name: '' }, phone: '', amount: null })
    expect(order).toMatchObject({ values: { shirt: 1 }, phone: null, amount: null, paid: false, paidAt: null })
  })

  it('a retry with the same key answers with the first order, and makes no other', async () => {
    const key = newId()
    const first = await create({}, key)
    const again = await create({}, key)
    expect(again.replayed).toBe(true)
    expect(again.order).toEqual(first.order)
    expect(await db.$count(orders)).toBe(1)
  })

  it('a double tap (two at once, one key) makes one order and one code', async () => {
    const key = newId()
    const [one, two] = await Promise.all([create({}, key), create({}, key)])
    expect(one.order.id).toBe(two.order.id)
    expect([one.replayed, two.replayed].sort()).toEqual([false, true])
    expect(await db.$count(orders)).toBe(1)
    expect((await create()).order.code).not.toBe(one.order.code)
  })

  it('the same key with other details is refused (422), and changes nothing', async () => {
    const key = newId()
    await create({}, key)
    expect(await refusal(create({ amount: 9000 }, key))).toBe('422 IDEMPOTENCY_MISMATCH')
    expect(await db.$count(orders)).toBe(1)
  })

  it('refuses values that don\'t fit the version, by field, and stores nothing (the key stays usable)', async () => {
    const key = newId()
    const error = await create({ values: { shirt: 1000, extra: 1 }, amount: 7000 }, key).catch((e: { statusCode: number, data: unknown }) => e)
    expect(error).toMatchObject({
      statusCode: 422,
      data: {
        code: 'SLIP_VALUES_INVALID',
        fieldErrors: { 'values.shirt': ['From 0 to 999'], 'values.extra': ['Not a value of this slip'] },
      },
    })
    expect(await refusal(create({ values: {} }, key))).toBe('422 SLIP_VALUES_INVALID') // Shirt is required
    expect(await db.$count(orders)).toBe(0)
    expect(await db.$count(idempotencyKeys)).toBe(0)
    expect((await create({}, key)).order.code).toMatch(CODE)
    expect(await db.$count(orders)).toBe(1)
  })

  it('a code the shop already has is never reused: it saves again with a new code (D58)', async () => {
    const { order: first } = await create()
    newCode.mockReturnValueOnce(first.code).mockReturnValueOnce(first.code)
    const { order: second } = await create()
    expect(second.code).toMatch(CODE)
    expect(second.code).not.toBe(first.code)
    expect(newCode).toHaveBeenCalledTimes(4) // first, taken, taken, a new one
    expect(await db.$count(orders)).toBe(2)
    expect(await db.$count(auditEvents, eq(auditEvents.action, 'order.create'))).toBe(2)
  })

  it('gives up after five taken codes, changes nothing and leaves the key usable', async () => {
    const { order: first } = await create()
    newCode.mockReturnValue(first.code)
    const key = newId()
    await expect(create({}, key)).rejects.toThrow()
    expect(await db.$count(orders)).toBe(1)
    expect(await db.$count(idempotencyKeys)).toBe(1) // only the first order's
    newCode.mockImplementation(() => 'ZZZZZ')
    expect((await create({}, key)).order.code).toBe('ZZZZZ')
  })

  it('refuses any version but the shop\'s activated one (409 TEMPLATE_CHANGED), and stores nothing', async () => {
    const other = await createTestTemplate(db, owner.userId)
    expect(await refusal(create({ templateVersionId: other.versionId }))).toBe('409 TEMPLATE_CHANGED')
    expect(await refusal(create({ templateVersionId: newId() }))).toBe('409 TEMPLATE_CHANGED')
    await db.delete(slipTemplateActivations).where(eq(slipTemplateActivations.shopId, owner.shopId))
    expect(await refusal(create())).toBe('409 TEMPLATE_CHANGED')
    expect(await db.$count(orders)).toBe(0)
  })

  it('a version the shop was moved off is refused; the new one is accepted', async () => {
    const versionId = await moveToVersion2()
    expect(await refusal(create())).toBe('409 TEMPLATE_CHANGED')
    expect((await create({ templateVersionId: versionId })).order.templateVersionNumber).toBe(2)
  })

  it('stops the batch when the shop\'s activation changes between the check and the write', async () => {
    // Move the shop, or remove its activation, just as the slip's batch runs: the guard must stop it.
    for (const change of [
      () => moveToVersion2(),
      () => db.delete(slipTemplateActivations).where(eq(slipTemplateActivations.shopId, owner.shopId)),
    ]) {
      const racing = new Proxy(db, {
        get(target, key, receiver) {
          if (key === 'batch') {
            return async (statements: unknown) => {
              await change()
              return target.batch(statements as never)
            }
          }
          return Reflect.get(target, key, receiver)
        },
      })
      expect(await refusal(createOrder(racing, actor, { input: input(), key: newId(), now: NOW }))).toBe('409 TEMPLATE_CHANGED')
      expect(await db.$count(orders)).toBe(0)
      await setUp()
    }
  })

  it('a retry after the platform published again still answers with the saved order', async () => {
    const key = newId()
    const first = await create({}, key)
    await moveToVersion2()
    const again = await create({}, key)
    expect(again).toMatchObject({ replayed: true, order: { id: first.order.id, templateVersionNumber: 1 } })
  })
})

describe('getOrder (the reprint)', () => {
  it('keeps the code, the version and the shop copy it was saved with', async () => {
    const { order } = await create()
    await moveToVersion2(counterDesign({ width: 900 }))
    await db.update(shopSettings).set({ phone: '099999999' }).where(eq(shopSettings.shopId, owner.shopId))
    await db.update(exchangeRate).set({ rate: 4100 })
    const reopened = await getOrder(db, actor, order.id)
    expect(reopened).toEqual(order)
    expect(reopened.design.svgSource).toContain('viewBox="0 0 800 560"')
  })

  it('answers 404 for no such order', async () => {
    expect(await refusal(getOrder(db, actor, newId()))).toBe('404 NOT_FOUND')
  })
})

describe('listOrders', () => {
  it('newest first, a page at a time', async () => {
    const made: string[] = []
    for (let i = 0; i < 3; i++) made.push((await createOrder(db, actor, { input: input(), key: newId(), now: new Date(NOW.getTime() + i * 1000) })).order.id)
    const page = await listOrders(db, actor, { page: 1, pageSize: 2 })
    expect(page.items.map(item => item.id)).toEqual([made[2], made[1]])
    expect(page).toMatchObject({ total: 3, page: 1, pageSize: 2 })
    expect(page.items[0]).toEqual({ id: made[2], code: expect.stringMatching(CODE), date: '2026-11-18', customerName: null, dueDate: null, phone: '012345678', amount: 7000, currency: 'USD', paid: false, status: 'open', stage: 'received', createdAt: new Date(NOW.getTime() + 2000).toISOString() })
  })
})

describe('listOrders search and filters', () => {
  it('finds historical and new slips by exact code or phone', async () => {
    const one = (await create({ phone: '012345678' })).order
    const two = (await create({ phone: '099888777' })).order
    const three = (await create({ phone: '012345678' })).order
    await db.update(orders).set({ status: 'cancelled', cancelledAt: NOW }).where(eq(orders.id, three.id))
    const codes = async (query: Partial<Parameters<typeof listOrders>[2]>) => (await listOrders(db, actor, { page: 1, pageSize: 20, ...query })).items.map(item => item.code)
    expect(await codes({ search: two.code })).toEqual([two.code])
    expect(await codes({ search: `#${one.code.toLowerCase()}` })).toEqual([one.code])
    expect(await codes({ search: '012345678' })).toEqual([three.code, one.code])
    expect(await codes({ search: 'Dara' })).toEqual([])
    expect(await codes({ search: '9' })).toEqual([])
    expect(await codes({ search: 'K7M4Q' })).toEqual([])
  })
})

describe('shopSlipTemplate', () => {
  it('is the shop\'s activated version, not the template\'s latest; none before activation', async () => {
    const { versionId } = await publishTestVersion(db, { ...template, userId: owner.userId, number: 2, design: counterDesign() })
    expect(await shopSlipTemplate(db, actor)).toEqual({ templateId: template.templateId, name: 'Linda slip', versionId: template.versionId, versionNumber: 1, design: counterDesign() })
    await activateTestTemplate(db, { shopId: owner.shopId, versionId })
    expect((await shopSlipTemplate(db, actor))?.versionNumber).toBe(2)
    await db.delete(slipTemplateActivations).where(eq(slipTemplateActivations.shopId, owner.shopId))
    expect(await shopSlipTemplate(db, actor)).toBeNull()
  })
})
