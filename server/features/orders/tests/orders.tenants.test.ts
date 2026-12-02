import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { orders } from '#server/features/orders/orders.schema'
import type { CreateOrderInput } from '#shared/contracts/orders'
import { backfillReceiptSnapshots, createOrder, getOrder, listOrders, orderSlip, savedReceiptPng, todaySlips } from '#server/features/orders'
import { activateSvgTemplate, createSvgTemplate, getShopActiveSvg, publishSvgTemplate, shopSlipTemplate, updateSvgTemplate } from '#server/features/templates'
import type { PlatformActor, ShopActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { newId } from '#server/utils/ids'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'
import { activateTestTemplate, createTestTemplate } from '#server/tests/support/slips'
import { updateReceiptSnapshotStatement } from '#server/features/orders/orders.repository'

// Two shops (security.md → Tenant isolation): one shop never reads, uses or numbers into another's
// slips or slip template; another shop's slip answers the same 404 as a missing one.

let db: Db
let a: ShopActor
let b: ShopActor
let templateA: { templateId: string, versionId: string }
let templateB: { templateId: string, versionId: string }

const actorOf = (owner: { shopId: string, userId: string }): ShopActor => ({ userId: owner.userId, shopId: owner.shopId, role: 'owner', statements: [] })

beforeEach(async () => {
  db = await createTestDb()
  const ownerA = await createOwner(db, { name: 'Alpha Wash' })
  const ownerB = await createOwner(db, { name: 'Beta Wash' })
  a = actorOf(ownerA)
  b = actorOf(ownerB)
  templateA = await createTestTemplate(db, ownerA.userId, { name: 'Alpha slip' })
  templateB = await createTestTemplate(db, ownerB.userId, { name: 'Beta slip' })
  await activateTestTemplate(db, { shopId: a.shopId, versionId: templateA.versionId })
  await activateTestTemplate(db, { shopId: b.shopId, versionId: templateB.versionId })
})

const input = (templateVersionId: string): CreateOrderInput => ({ templateVersionId, values: { shirt: 2 }, phone: '', amount: 7000, totalSource: 'manual' })

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string } }) => `${error.statusCode} ${error.data?.code}`)
}

describe('orders across two shops', () => {
  it('counts only the shop’s current non-void slip charges after an idempotent correction', async () => {
    const now = new Date('2026-11-30T17:00:00.000Z')
    const { order: original } = await createOrder(db, a, { input: input(templateA.versionId), key: newId(), now })
    const replaces = { id: original.id, version: original.version }
    expect(await refusal(createOrder(db, b, { input: { ...input(templateB.versionId), replaces }, key: newId(), now }))).toBe('404 NOT_FOUND')
    expect(await refusal(createOrder(db, a, { input: { ...input(templateA.versionId), replaces: { ...replaces, version: 2 } }, key: newId(), now }))).toBe('409 VERSION_CONFLICT')
    expect((await getOrder(db, a, original.id)).status).toBe('open')
    await createOrder(db, b, { input: input(templateB.versionId), key: newId(), now })
    await createOrder(db, a, { input: input(templateA.versionId), key: newId(), now: new Date(now.getTime() - 1) })

    const correction = { input: { ...input(templateA.versionId), replaces, amount: 5000 }, key: newId(), now }
    const { order: replacement } = await createOrder(db, a, correction)
    expect(replacement.code).toMatch(/^[2-9A-HJKMNP-RT-Z]{5}$/)
    expect((await getOrder(db, a, original.id))).toMatchObject({ amount: 7000, status: 'cancelled', version: 2 })
    expect(await createOrder(db, a, correction)).toMatchObject({ order: { id: replacement.id }, replayed: true })
    expect(await refusal(createOrder(db, a, { ...correction, key: newId() }))).toBe('409 SLIP_ALREADY_VOID')
    expect(await todaySlips(db, a, now)).toEqual({ date: '2026-12-01', count: 1, charges: [{ currency: 'USD', amount: 5000 }] })
    expect(await todaySlips(db, b, now)).toEqual({ date: '2026-12-01', count: 1, charges: [{ currency: 'USD', amount: 7000 }] })
  })

  it('a code is unique within one shop, so the same code in two shops is two orders', async () => {
    const one = await createOrder(db, a, { input: input(templateA.versionId), key: newId() })
    await db.update(orders).set({ code: 'K7M4Q' }).where(eq(orders.id, one.order.id))
    const two = await createOrder(db, b, { input: input(templateB.versionId), key: newId() })
    await db.update(orders).set({ code: 'K7M4Q' }).where(eq(orders.id, two.order.id))
    expect(one.order.id).not.toBe(two.order.id)
    // The same code searched in each shop finds only that shop's own.
    expect((await listOrders(db, a, { page: 1, pageSize: 20, search: 'K7M4Q' })).items.map(item => item.id)).toEqual([one.order.id])
    expect((await listOrders(db, b, { page: 1, pageSize: 20, search: '#k7m4q' })).items.map(item => item.id)).toEqual([two.order.id])
  })

  it('another shop\'s order answers 404 and is never listed', async () => {
    const { order } = await createOrder(db, a, { input: input(templateA.versionId), key: newId() })
    expect(await refusal(getOrder(db, b, order.id))).toBe('404 NOT_FOUND')
    expect((await listOrders(db, b, { page: 1, pageSize: 20 })).total).toBe(0)
    expect((await listOrders(db, a, { page: 1, pageSize: 20 })).total).toBe(1)
    // The same code searched in the other shop finds only its own (none yet).
    expect((await listOrders(db, b, { page: 1, pageSize: 20, search: order.code })).total).toBe(0)
  })

  it('a shop fills only its own activated version, and sees only its own', async () => {
    // Another shop's version and a made-up id answer the same: nothing says the version exists.
    expect(await refusal(createOrder(db, b, { input: input(templateA.versionId), key: newId() }))).toBe('409 TEMPLATE_CHANGED')
    expect(await refusal(createOrder(db, b, { input: input(newId()), key: newId() }))).toBe('409 TEMPLATE_CHANGED')
    expect((await shopSlipTemplate(db, b))?.templateId).toBe(templateB.templateId)
    expect((await shopSlipTemplate(db, a))?.templateId).toBe(templateA.templateId)
  })

  it('the same idempotency key in two shops is two keys', async () => {
    const key = newId()
    const one = await createOrder(db, a, { input: input(templateA.versionId), key })
    const two = await createOrder(db, b, { input: input(templateB.versionId), key })
    expect([one.replayed, two.replayed]).toEqual([false, false])
    expect(one.order.id).not.toBe(two.order.id)
  })
})

it('backfills receipt images across shops and retries a failed write without changing the slips', async () => {
  const { order: alpha } = await createOrder(db, a, { input: input(templateA.versionId), key: newId() })
  const { order: beta } = await createOrder(db, b, { input: input(templateB.versionId), key: newId() })
  const alphaKey = `receipts/${a.shopId}/${alpha.id}.png`
  const betaKey = `receipts/${b.shopId}/${beta.id}.png`
  const images = new Map<string, Uint8Array<ArrayBuffer>>()
  let failAlphaWrite = true
  const store = {
    read: async (key: string) => images.get(key) ?? null,
    write: async (key: string, png: Uint8Array<ArrayBuffer>) => {
      if (key === alphaKey && failAlphaWrite) throw new Error('Receipt storage temporarily unavailable')
      images.set(key, png)
    },
  }
  const now = new Date('2026-11-30T17:00:00.000Z')
  const alphaReceipt = { shopId: a.shopId, orderId: alpha.id }

  await db.batch([updateReceiptSnapshotStatement(db, { ...alphaReceipt, shopId: b.shopId, snapshotAt: now, retryAt: null })])
  expect((await orderSlip(db, alphaReceipt))?.receiptSnapshotAt).toBeNull()

  expect(await backfillReceiptSnapshots(db, { store, now })).toEqual({ saved: 1, deferred: 1 })
  expect([...images.keys()]).toEqual([betaKey])
  const savedBeta = images.get(betaKey)!
  expect([...savedBeta.slice(0, 4)]).toEqual([137, 80, 78, 71])
  expect(await backfillReceiptSnapshots(db, { store, now })).toEqual({ saved: 0, deferred: 0 })

  failAlphaWrite = false
  const afterRetry = new Date('2026-11-30T18:00:00.000Z')
  expect(await backfillReceiptSnapshots(db, { store, now: afterRetry })).toEqual({ saved: 1, deferred: 0 })
  const savedAt = (await orderSlip(db, alphaReceipt))?.receiptSnapshotAt
  expect(savedAt).toBeInstanceOf(Date)
  await db.batch([updateReceiptSnapshotStatement(db, { ...alphaReceipt, snapshotAt: null, retryAt: afterRetry })])
  expect((await orderSlip(db, alphaReceipt))?.receiptSnapshotAt).toEqual(savedAt)
  expect(await backfillReceiptSnapshots(db, { store, now: afterRetry })).toEqual({ saved: 0, deferred: 0 })
  expect([...images.get(alphaKey)!.slice(0, 4)]).toEqual([137, 80, 78, 71])
  expect(images.get(betaKey)).toBe(savedBeta)
  expect(await getOrder(db, a, alpha.id)).toEqual(alpha)
  expect(await getOrder(db, b, beta.id)).toEqual(beta)
  expect(await refusal(savedReceiptPng(db, { store, shopId: b.shopId, orderId: alpha.id }))).toBe('404 NOT_FOUND')
})

it('pins a published SVG per shop and keeps receipt snapshots scoped to their shop', async () => {
  const admin: PlatformActor = { userId: a.userId, platformRole: 'superadmin' }
  const draft = await createSvgTemplate(db, admin, {
    name: 'City Wash',
    appValues: [],
    svg: '<svg viewBox="0 0 800 560"><text x="40" y="80" data-field="shirt"></text></svg>',
    fields: [{ key: 'shirt', label: 'Shirt', required: true, type: 'whole_number' }],
  })
  const first = await publishSvgTemplate(db, admin, { id: draft.id, version: draft.version })
  const firstId = first.published!.id
  await activateSvgTemplate(db, admin, { shopId: a.shopId, input: { versionId: firstId, activeVersionId: templateA.versionId } })
  expect((await shopSlipTemplate(db, a))?.versionId).toBe(firstId)
  expect((await shopSlipTemplate(db, b))?.versionId).toBe(templateB.versionId)
  expect((await getShopActiveSvg(db, b.shopId))?.id).toBe(templateB.versionId)

  const body = { ...input(firstId), amount: null }
  expect(await refusal(createOrder(db, b, { input: body, key: newId() }))).toBe('409 TEMPLATE_CHANGED')
  const { order } = await createOrder(db, a, { input: body, key: newId() })
  const bytes = new Map<string, Uint8Array<ArrayBuffer>>()
  const store = {
    read: async (key: string) => bytes.get(key) ?? null,
    write: async (key: string, value: Uint8Array<ArrayBuffer>) => {
      bytes.set(key, value)
    },
  }
  const png = await savedReceiptPng(db, { store, shopId: a.shopId, orderId: order.id })
  expect([...png.slice(0, 4)]).toEqual([137, 80, 78, 71])
  expect(await savedReceiptPng(db, { store, shopId: a.shopId, orderId: order.id })).toBe(png)
  expect(await refusal(savedReceiptPng(db, { store, shopId: b.shopId, orderId: order.id }))).toBe('404 NOT_FOUND')

  const updated = await updateSvgTemplate(db, admin, {
    id: first.id,
    input: { name: first.name, version: first.version, fields: first.fields, appValues: first.appValues, svg: first.svg.replace('x="40"', 'x="45"') },
  })
  const second = await publishSvgTemplate(db, admin, { id: updated.id, version: updated.version })
  const secondId = second.published!.id
  expect((await shopSlipTemplate(db, a))?.versionId).toBe(firstId)
  expect(await refusal(activateSvgTemplate(db, admin, { shopId: a.shopId, input: { versionId: secondId, activeVersionId: null } }))).toBe('409 VERSION_CONFLICT')
  await activateSvgTemplate(db, admin, { shopId: a.shopId, input: { versionId: secondId, activeVersionId: firstId } })
  expect(await refusal(createOrder(db, a, { input: body, key: newId() }))).toBe('409 TEMPLATE_CHANGED')
  expect((await shopSlipTemplate(db, a))?.versionId).toBe(secondId)
  expect((await getOrder(db, a, order.id)).templateVersionId).toBe(firstId)
})
