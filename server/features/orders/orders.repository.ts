import { and, asc, count, desc, eq, isNull, lte, ne, or, sql } from 'drizzle-orm'
import type { OrderListQuery, OrderPricing, OrderStage, OrderStatus, TodaySlips } from '#shared/contracts/orders'
import type { SlipValues } from '#shared/contracts/slip-design'
import type { Db, Statement } from '#server/utils/batch'
import { updateAtVersion } from '#server/utils/batch'
import { firstRow } from '#server/utils/query'
import { orderCounters, orders } from './orders.schema'
import type { OrderShopCopy } from './orders.schema'

/**
 * The shop's orders and their counter (data-model → orders). Shop-owned: every function takes the
 * shop's id and filters by it, so another shop's order is never found.
 */

// --- Reads ---

const orderColumns = {
  id: orders.id,
  code: orders.code,
  date: orders.date,
  templateVersionId: orders.templateVersionId,
  values: orders.values,
  shop: orders.shop,
  customerId: orders.customerId,
  customerName: orders.customerName,
  dueDate: orders.dueDate,
  phone: orders.phone,
  amount: orders.amount,
  pricing: orders.pricing,
  paid: orders.paid,
  status: orders.status,
  stage: orders.stage,
  paidAt: orders.paidAt,
  readyAt: orders.readyAt,
  pickedUpAt: orders.pickedUpAt,
  cancelledAt: orders.cancelledAt,
  receiptSnapshotAt: orders.receiptSnapshotAt,
  version: orders.version,
  createdAt: orders.createdAt,
}

export interface OrderRow {
  id: string
  code: string
  date: string
  templateVersionId: string
  values: SlipValues
  shop: OrderShopCopy
  customerId: string | null
  customerName: string | null
  dueDate: string | null
  phone: string | null
  amount: number | null
  pricing: OrderPricing | null
  paid: boolean
  status: OrderStatus
  stage: OrderStage
  paidAt: Date | null
  readyAt: Date | null
  pickedUpAt: Date | null
  cancelledAt: Date | null
  receiptSnapshotAt: Date | null
  version: number
  createdAt: Date
}

export function findOrder(db: Db, shopId: string, orderId: string): Promise<OrderRow | undefined> {
  return firstRow(db.select(orderColumns).from(orders).where(and(eq(orders.shopId, shopId), eq(orders.id, orderId))))
}

export interface OrderFilter {
  /** Exact, upper case: the unique `(shop_id, code)` index. */
  code?: string
  /** Exact E.164 (`orders_shop_phone_idx`): one phone may have several orders. */
  phone?: string
}

/** The shop's orders, newest first (`orders_shop_created_idx`), filtered, a page at a time, with how many match. */
export async function listOrders(db: Db, shopId: string, query: OrderFilter & Pick<OrderListQuery, 'page' | 'pageSize'>): Promise<{ rows: OrderRow[], total: number }> {
  const { page, pageSize, code, phone } = query
  const where = and(
    eq(orders.shopId, shopId),
    code === undefined ? undefined : eq(orders.code, code),
    phone === undefined ? undefined : eq(orders.phone, phone),
  )
  const [rows, [counted]] = await db.batch([
    db.select(orderColumns).from(orders).where(where).orderBy(desc(orders.createdAt), desc(orders.id)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(orders).where(where),
  ])
  return { rows, total: counted?.total ?? 0 }
}

export function todaysSlipCharges(db: Db, options: { shopId: string, date: string }) {
  const { shopId, date } = options
  const currency = sql<TodaySlips['charges'][number]['currency']>`json_extract(${orders.shop}, '$.currency')`
  return db.select({
    currency,
    count: count(),
    amount: sql<number | null>`sum(${orders.amount})`,
  }).from(orders)
    .where(and(eq(orders.shopId, shopId), eq(orders.date, date), ne(orders.status, 'cancelled')))
    .groupBy(currency)
}

/** Across shops: receipt keys due for the bounded snapshot backfill. */
export function dueReceiptSnapshots(db: Db, options: { now: Date, limit: number }) {
  const { now, limit } = options
  return db.select({ shopId: orders.shopId, orderId: orders.id })
    .from(orders)
    .where(and(isNull(orders.receiptSnapshotAt), or(isNull(orders.receiptSnapshotRetryAt), lte(orders.receiptSnapshotRetryAt, now))))
    .orderBy(asc(orders.receiptSnapshotRetryAt), asc(orders.id))
    .limit(limit)
}

/** Updates internal snapshot progress without editing the receipt or its business version. */
export function updateReceiptSnapshotStatement(db: Db, options: { shopId: string, orderId: string, snapshotAt: Date | null, retryAt: Date | null }): Statement {
  const { shopId, orderId, snapshotAt, retryAt } = options
  return db.update(orders)
    .set({ receiptSnapshotAt: snapshotAt, receiptSnapshotRetryAt: retryAt })
    .where(and(eq(orders.shopId, shopId), eq(orders.id, orderId), isNull(orders.receiptSnapshotAt)))
}

// --- Write statements ---

export function voidSlipStatement(db: Db, options: { shopId: string, id: string, version: number, now: Date }): Statement {
  const { shopId, id, version, now } = options
  return updateAtVersion(db, orders, { shopId, id, version }, {
    status: 'cancelled',
    pickedUpAt: null,
    cancelledAt: now,
    updatedAt: now,
  }, ne(orders.status, 'cancelled'))
}

/** Raises the shop's counter by one (the first order makes its row): the next statement reads it. */
export function raiseCounterStatement(db: Db, shopId: string): Statement {
  return db.insert(orderCounters).values({ shopId, lastNumber: 1 })
    .onConflictDoUpdate({ target: orderCounters.shopId, set: { lastNumber: sql`${orderCounters.lastNumber} + 1` } })
}

interface NewOrder {
  id: string
  /** The slip's short code (`newOrderCode`). */
  code: string
  shopId: string
  date: string
  templateVersionId: string
  values: SlipValues
  shop: OrderShopCopy
  phone: string | null
  amount: number | null
  pricing: OrderPricing | null
  userId: string
  now: Date
}

/**
 * The order, with the code it's given and the next internal number from the shop's counter as raised
 * by `raiseCounterStatement` just before it in the same batch (architecture → Atomic writes). The
 * `(shop_id, code)` index refuses a code the shop already has, which fails the whole batch.
 */
export function insertOrderStatement(db: Db, order: NewOrder): Statement {
  const { id, code, shopId, date, templateVersionId, values, shop, phone, amount, pricing, userId, now } = order
  return db.insert(orders).values({
    id,
    shopId,
    code,
    number: sql`(select ${orderCounters.lastNumber} from ${orderCounters} where ${orderCounters.shopId} = ${shopId})`,
    date,
    templateVersionId,
    values,
    shop,
    // Kept for slips saved before D47; a new slip has no customer, due day or payment.
    customerId: null,
    customerName: null,
    dueDate: null,
    phone,
    amount,
    pricing,
    paid: false,
    paidAt: null,
    status: 'open',
    version: 1,
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
  })
}
