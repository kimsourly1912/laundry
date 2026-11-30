import { getSvgTemplate } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { template: ['read'] })
  const id = readIdParam(event, 'id', 'This slip template')
  return getSvgTemplate(useDb(), id)
})
