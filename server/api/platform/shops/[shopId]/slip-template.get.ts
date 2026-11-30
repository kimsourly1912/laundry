import { getShopActiveSvg } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { template: ['read'] })
  const shopId = readIdParam(event, 'shopId', 'This shop')
  return { active: await getShopActiveSvg(useDb(), shopId) }
})
