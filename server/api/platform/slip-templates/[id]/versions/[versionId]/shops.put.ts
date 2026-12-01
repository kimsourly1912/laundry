import { moveShopsSchema } from '#shared/contracts/svg-slip-template'
import { moveShopsToVersion } from '#server/features/templates'

/** Moves shops to this version (D52): changes what each shop fills, so it also needs `shop: ['update']`. */
export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { template: ['write'], shop: ['update'] })
  const templateId = readIdParam(event, 'id', 'This slip template')
  const versionId = readIdParam(event, 'versionId', 'This version')
  const input = await readValidBody(event, moveShopsSchema)
  return { items: await moveShopsToVersion(useDb(), actor, { templateId, versionId, input }) }
})
