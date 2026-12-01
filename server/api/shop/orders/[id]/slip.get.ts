import { receiptSnapshots } from '#server/utils/receipt-snapshots'
import { orderSlip, savedReceiptPng } from '#server/features/orders'

/**
 * `GET /api/shop/orders/:id/slip`: the saved slip's PNG, the same image Telegram sends. A slip
 * saved on a retired template is served from its stored image only (410 without one, plan §4).
 */
export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { order: ['read'] })
  const orderId = readIdParam(event, 'id', 'This slip')
  const db = useDb()
  const key = { shopId: actor.shopId, orderId }
  const slip = await orderSlip(db, key)
  if (!slip) throw notFound('This slip')
  return imageResponse(await savedReceiptPng(db, { ...key, store: receiptSnapshots, slip }), 'image/png')
})
