import { receiptSnapshots } from '#server/utils/receipt-snapshots'
import { orderSlip, readReceiptSnapshot, savedReceiptPng } from '#server/features/orders'
import { renderFilledSlipSvg } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { order: ['read'] })
  const orderId = readIdParam(event, 'id', 'This slip')
  const db = useDb()
  const key = { shopId: actor.shopId, orderId }
  const slip = await orderSlip(db, key)
  if (!slip) throw notFound('This slip')
  if (slip.design.svgSource !== undefined) {
    return imageResponse(await savedReceiptPng(db, { ...key, store: receiptSnapshots, slip }), 'image/png')
  }
  const snapshot = await readReceiptSnapshot(receiptSnapshots, key)
  if (snapshot) return imageResponse(snapshot, 'image/png')
  return svgResponse(await renderFilledSlipSvg(db, slip))
})
