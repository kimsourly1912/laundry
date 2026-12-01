import { shopSlipStatusQuerySchema } from '#shared/contracts/svg-slip-template'
import { shopSlipStatuses } from '#server/features/templates'

/** The slip template of each shop on a page of the Shops list (D52). */
export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { template: ['read'], shop: ['read'] })
  const { shopIds } = readValidQuery(event, shopSlipStatusQuerySchema)
  return { items: await shopSlipStatuses(useDb(), shopIds) }
})
