import { SLIP_TEMPLATE_BODY_MAX, updateSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import { updateSvgTemplate } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { template: ['write'] })
  const id = readIdParam(event, 'id', 'This slip template')
  const input = await readValidBody(event, updateSvgTemplateSchema, { maxBytes: SLIP_TEMPLATE_BODY_MAX })
  return updateSvgTemplate(useDb(), actor, { id, input })
})
