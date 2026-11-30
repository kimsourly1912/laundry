import { todaySlips } from '#server/features/orders'

export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { order: ['read'] })
  return todaySlips(useDb(), actor)
})
