/** The orders feature's public API (docs/server/architecture.md → Features). */
export { createOrder, getOrder, listOrders, orderImage, orderSlip, orderSlipSvg, previewOrderDraft, todaySlips } from './orders.service'
export { backfillReceiptSnapshots, readReceiptSnapshot, savedReceiptPng } from './receipt-snapshots'
export type { ReceiptSnapshots } from './receipt-snapshots'
