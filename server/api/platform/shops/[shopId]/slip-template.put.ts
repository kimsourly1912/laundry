import { activateSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import { activateSvgTemplate } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { template: ['write'], shop: ['update'] })
  const shopId = readIdParam(event, 'shopId', 'This shop')
  const input = await readValidBody(event, activateSvgTemplateSchema)
  return { active: await activateSvgTemplate(useDb(), actor, { shopId, input }) }
})
