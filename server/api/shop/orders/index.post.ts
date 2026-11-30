import { createOrderSchema } from '#shared/contracts/orders'
import { receiptSnapshots } from '#server/utils/receipt-snapshots'
import { createOrder, savedReceiptPng } from '#server/features/orders'

/** `POST /api/shop/orders` with an `Idempotency-Key`: 201 with the new order, 200 with it again on a replay. */
export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { order: ['create'] })
  const key = readIdempotencyKey(event)
  const input = await readValidBody(event, createOrderSchema)
  const { order, replayed } = await createOrder(useDb(), actor, { input, key })
  if (order.design.svgSource !== undefined) {
    event.waitUntil(savedReceiptPng(useDb(), { store: receiptSnapshots, shopId: actor.shopId, orderId: order.id })
      .catch(() => log('warn', 'Saved receipt snapshot will be retried on demand', { orderId: order.id }, event)))
  }
  setResponseStatus(event, replayed ? 200 : 201)
  return order
})
