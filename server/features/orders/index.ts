/** The orders feature's public API (docs/server/architecture.md → Features). */
export { createOrder, getOrder, listOrders, orderSlip, todaySlips } from './orders.service'
export { backfillReceiptSnapshots, savedReceiptPng } from './receipt-snapshots'
export type { ReceiptSnapshots } from './receipt-snapshots'
