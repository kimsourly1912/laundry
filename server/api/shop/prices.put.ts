import { savePricesSchema } from '#shared/contracts/prices'
import { savePrices } from '#server/features/prices'

/** `PUT /api/shop/prices`: the owner saves the changed prices in one write (D56). */
export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { price: ['write'] })
  const input = await readValidBody(event, savePricesSchema)
  return savePrices(useDb(), actor, input)
})
