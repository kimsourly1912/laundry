import { getPriceList } from '#server/features/prices'

/** `GET /api/shop/prices`: the active slip's items and the shop's prices (D56), the shop from the session. */
export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { price: ['read'] })
  return getPriceList(useDb(), actor)
})
