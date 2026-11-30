import { publishSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import { publishSvgTemplate } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { template: ['write'] })
  const id = readIdParam(event, 'id', 'This slip template')
  const { version } = await readValidBody(event, publishSvgTemplateSchema)
  return publishSvgTemplate(useDb(), actor, { id, version })
})
