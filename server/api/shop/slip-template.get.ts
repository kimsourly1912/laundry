import { shopSlipTemplate } from '#server/features/templates'

/** `GET /api/shop/slip-template`: the shop's activated slip template, which New slip fills (D52). */
export default defineEventHandler(async (event) => {
  const actor = await requireShopPermission(event, { template: ['read'] })
  return { active: await shopSlipTemplate(useDb(), actor) }
})
