import { getSvgVersion } from '#server/features/templates'

export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { template: ['read'] })
  const templateId = readIdParam(event, 'id', 'This slip template')
  const versionId = readIdParam(event, 'versionId', 'This version')
  return getSvgVersion(useDb(), { templateId, versionId })
})
