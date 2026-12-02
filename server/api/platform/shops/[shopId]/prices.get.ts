import { priceProgress } from '#server/features/prices'

/** `GET /api/platform/shops/:shopId/prices`: how many of the shop's items have a price (D56), never the amounts. */
export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { shop: ['read'] })
  const shopId = readIdParam(event, 'shopId', 'The shop')
  return priceProgress(useDb(), shopId)
})
