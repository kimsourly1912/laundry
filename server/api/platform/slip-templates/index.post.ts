import { createSvgTemplateSchema, SLIP_TEMPLATE_BODY_MAX } from '#shared/contracts/svg-slip-template'
import { createSvgTemplate } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { template: ['write'] })
  const input = await readValidBody(event, createSvgTemplateSchema, { maxBytes: SLIP_TEMPLATE_BODY_MAX })
  const draft = await createSvgTemplate(useDb(), actor, input)
  setResponseStatus(event, 201)
  return draft
})
