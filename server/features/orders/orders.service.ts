import type { Page } from '#shared/contracts/common'
import { toPage } from '#shared/contracts/common'
import type { CreateOrderInput, OrderDetail, OrderListItem, OrderListQuery, OrderPricing, TodaySlips } from '#shared/contracts/orders'
import { toPhone } from '#shared/contracts/phone'
import { checkFill, cleanValues } from '#shared/slip/values'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import { slipTotal } from '#shared/slip/total'
import type { Db } from '#server/utils/batch'
import { isUniqueViolation, requireOneChange, runBatch } from '#server/utils/batch'
import { versionConflict } from '#server/utils/errors'
import { newId } from '#server/utils/ids'
import { shopDate } from '#server/utils/time'
import { auditStatement, runIdempotent } from '#server/features/platform'
import type { ShopActor } from '#server/features/identity'
import { shopCopy } from '#server/features/shops'
import type { ShopCopy } from '#server/features/shops'
import { shopPriceMap } from '#server/features/prices'
import type { SlipData, SlipDesign, SlipValues } from '#shared/contracts/slip-design'
import { orderableVersion, orderableVersionGuards, templateChangedForOrder, versionsById } from '#server/features/templates'
import { orderNotFound, pricesChanged, slipAlreadyVoid, slipValuesInvalid } from './orders.errors'
import * as repo from './orders.repository'
import { newOrderCode, parseOrderSearch } from './orders.rules'
import type { OrderRow } from './orders.repository'

/**
 * The shop's saved slips (plan §3): a filled slip, named by a short code. The shop and the person
 * come from the actor; the code, the day and the template version are the server's; every value
 * is checked against the version the slip is made on.
 */

function toListItem(row: OrderRow): OrderListItem {
  const { id, code, date, customerName, dueDate, phone, amount, paid, status, stage, createdAt } = row
  return { id, code, date, customerName, dueDate, phone, amount, currency: row.shop.currency, paid, status, stage, createdAt: createdAt.toISOString() }
}

const iso = (date: Date | null) => date?.toISOString() ?? null

export async function getOrder(db: Db, actor: ShopActor, orderId: string): Promise<OrderDetail> {
  const row = await repo.findOrder(db, actor.shopId, orderId)
  if (!row) throw orderNotFound()
  const versions = await versionsById(db, [row.templateVersionId])
  const version = versions.get(row.templateVersionId)
  // The version is restricted from deletion while an order uses it (data-model → template_versions).
  if (!version) throw orderNotFound()
  return {
    ...toListItem(row),
    customerId: row.customerId,
    templateId: version.templateId,
    templateVersionId: row.templateVersionId,
    templateVersionNumber: version.number,
    templateName: version.templateName,
    design: version.design,
    values: row.values,
    shop: row.shop,
    pricing: row.pricing,
    version: row.version,
    paidAt: iso(row.paidAt),
    readyAt: iso(row.readyAt),
    pickedUpAt: iso(row.pickedUpAt),
    cancelledAt: iso(row.cancelledAt),
  }
}

/**
 * The shop's orders, newest first. `search` is an exact slip code or phone (`parseOrderSearch`);
 * text that is neither matches nothing.
 */
export async function listOrders(db: Db, actor: ShopActor, query: OrderListQuery): Promise<Page<OrderListItem>> {
  const { search, page, pageSize } = query
  const wanted = search ? parseOrderSearch(search) : undefined
  if (wanted && 'none' in wanted) return toPage([], query, 0)
  const { rows, total } = await repo.listOrders(db, actor.shopId, { ...wanted, page, pageSize })
  return toPage(rows.map(toListItem), query, total)
}

export async function todaySlips(db: Db, actor: ShopActor, now = new Date()): Promise<TodaySlips> {
  const date = shopDate(now)
  const rows = await repo.todaysSlipCharges(db, { shopId: actor.shopId, date })
  return {
    date,
    count: rows.reduce((total, row) => total + row.count, 0),
    charges: rows.flatMap(row => row.amount === null ? [] : [{ currency: row.currency, amount: row.amount }]),
  }
}

/** How many codes one save tries: a taken code is one in millions, so a second try nearly always lands. */
const CODE_ATTEMPTS = 5

interface CreateOrderOptions {
  /** The validated request. */
  input: CreateOrderInput
  /** The `Idempotency-Key` header. */
  key: string
  now?: Date
}

/**
 * Saves a filled slip as a new order, at most once per idempotency key: a double tap or a retry
 * answers with the first order (`replayed`), whatever happened to the template since.
 *
 * - The version must be the shop's activated one (409 `TEMPLATE_CHANGED`).
 * - Every value must fit it (422 `SLIP_VALUES_INVALID`, by field); only its keys are stored.
 * - A total is worked out again from the shop's prices (D56): a `calculated` one that differs is 409
 *   `PRICES_CHANGED`; a `manual` one is kept as typed. Either way the slip keeps how it was made.
 * - One batch: the guard that the activation didn't change, the counter, the order (with its random
 *   code), the audit row and the idempotency key. A correction also voids the original.
 * - The code is unique in the shop (D58): when the `(shop_id, code)` index refuses one, the batch has
 *   changed nothing and runs again with a new code, up to `CODE_ATTEMPTS` times.
 */
export async function createOrder(db: Db, actor: ShopActor, options: CreateOrderOptions): Promise<{ order: OrderDetail, replayed: boolean }> {
  const { input, key, now = new Date() } = options
  const { shopId, userId } = actor
  const { id, replayed } = await runIdempotent(db, {
    scope: { shopId, actorUserId: userId, action: 'order.create', key },
    request: input,
    now,
    perform: async (keyStatement) => {
      const version = await orderableVersion(db, shopId, input.templateVersionId)
      const { values, phone, amount, replaces } = input
      const problems = checkFill(version.design, { values, phone, amount, paid: false })
      if (Object.keys(problems).length) throw slipValuesInvalid(problems)
      const shop = await shopCopy(db, shopId)
      if (!shop) throw orderNotFound()
      const cleaned = cleanValues(version.design, values)
      // The copy says the slip is in dollars, at the platform's rate of the moment (D59).
      const pricing = await orderPricing(db, { shopId, shop, design: version.design, values: cleaned, amount, source: input.totalSource })
      const orderId = newId()
      const actorContext = { userId, shopId, requestId: actor.requestId }
      if (replaces) {
        const original = await repo.findOrder(db, shopId, replaces.id)
        if (!original) throw orderNotFound()
        if (original.status === 'cancelled') throw slipAlreadyVoid()
        if (original.version !== replaces.version) throw versionConflict('This slip')
      }
      const save = (code: string) => runBatch(db, [
        ...orderableVersionGuards(db, shopId, version),
        ...(replaces
          ? [
              repo.voidSlipStatement(db, { shopId, ...replaces, now }),
              requireOneChange(db),
              auditStatement(db, actorContext, { action: 'order.void', targetType: 'order', targetId: replaces.id, data: { replacementId: orderId } }, now),
            ]
          : []),
        repo.raiseCounterStatement(db, shopId),
        repo.insertOrderStatement(db, {
          id: orderId,
          code,
          shopId,
          date: shopDate(now),
          templateVersionId: version.versionId,
          values: cleaned,
          shop,
          phone: toPhone(phone),
          amount,
          pricing,
          userId,
          now,
        }),
        auditStatement(db, actorContext, { action: 'order.create', targetType: 'order', targetId: orderId, data: { templateVersionId: version.versionId, ...(replaces && { replacesId: replaces.id }) } }, now),
        keyStatement(orderId),
      ], () => replaces ? versionConflict('This slip or its template') : templateChangedForOrder())
      for (let attempt = 1; ; attempt++) {
        try {
          await save(newOrderCode())
          return orderId
        }
        catch (error) {
          if (attempt >= CODE_ATTEMPTS || !isUniqueViolation(error, 'orders.code')) throw error
        }
      }
    },
  })
  return { order: await getOrder(db, actor, id), replayed }
}

interface PricingInput {
  shopId: string
  shop: ShopCopy
  design: SlipDesign
  values: SlipValues
  amount: number | null
  source: CreateOrderInput['totalSource']
}

/**
 * How the slip's total was made (D56), from the server's own prices: `null` for a slip without a
 * total. Prices and the slip are in dollars (D59); the platform's rate is kept for the riel figure.
 * A calculated total the form sent must be the one the prices make now (409 otherwise, so the owner
 * sees the new total before saving). The prices are read before the batch: a price changed in
 * between still leaves a slip whose lines and amount agree.
 */
async function orderPricing(db: Db, input: PricingInput): Promise<OrderPricing | null> {
  const { shopId, shop, design, values, amount, source } = input
  const fields = svgTemplateFields(design)
  if (!fields.some(field => field.type === 'money')) return null
  const prices = await shopPriceMap(db, shopId)
  const total = slipTotal({ fields, prices, values })
  if (source === 'calculated' && amount !== total.amount) throw pricesChanged()
  return { source, calculated: total.amount, lines: total.lines, unpriced: total.unpriced, priceCurrency: 'USD', rate: shop.exchangeRate }
}

// --- For the slip sent on Telegram (plan step 4) ---

/**
 * What the customer's picture is drawn from, for a message already queued: the order's version, its
 * values and its shop copy. No actor: the caller holds the order from the outbox, which names its
 * shop. `undefined` when there's no such order of that shop.
 */
export async function orderSlip(db: Db, order: { shopId: string, orderId: string }) {
  const row = await repo.findOrder(db, order.shopId, order.orderId)
  if (!row) return undefined
  const versions = await versionsById(db, [row.templateVersionId])
  const version = versions.get(row.templateVersionId)
  if (!version) return undefined
  return {
    code: row.code,
    status: row.status,
    receiptSnapshotAt: row.receiptSnapshotAt,
    design: version.design,
    data: {
      values: row.values,
      order: { code: row.code, date: row.date, phone: row.phone, amount: row.amount, paid: row.paid, customerName: row.customerName, dueDate: row.dueDate, qrUrl: null },
      shop: row.shop,
    } satisfies SlipData,
  }
}
