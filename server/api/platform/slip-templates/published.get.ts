import { svgTemplateListQuerySchema } from '#shared/contracts/svg-slip-template'
import { listSvgTemplates } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { template: ['read'] })
  const query = readValidQuery(event, svgTemplateListQuerySchema)
  return listSvgTemplates(useDb(), { ...query, publishedOnly: true })
})
