import { apiError, ErrorCodes, notFound, versionConflict } from '#server/utils/errors'

export const TemplateErrorCodes = {
  TEMPLATE_NAME_TAKEN: 'TEMPLATE_NAME_TAKEN',
  TEMPLATE_CHANGED: 'TEMPLATE_CHANGED',
  SLIP_IMAGE_MISSING: 'SLIP_IMAGE_MISSING',
} as const

export function templateNotFound() {
  return notFound('The template')
}

export function templateChanged() {
  // The editor shows its own words for this one; the message is for other callers.
  return versionConflict('This template')
}

export function templateNameTaken() {
  return apiError(409, TemplateErrorCodes.TEMPLATE_NAME_TAKEN, 'Another template already has this name.', { fieldErrors: { name: ['Another template already has this name'] } })
}

export function nothingToPublish(number: number) {
  return apiError(409, ErrorCodes.INVALID_STATE, `Nothing changed since version ${number}.`)
}

/**
 * 409: the slip was filled on a version that is no longer the shop's activated one (the platform
 * moved the shop meanwhile). The owner reloads the form and checks it.
 */
export function templateChangedForOrder() {
  return apiError(409, TemplateErrorCodes.TEMPLATE_CHANGED, 'This paper slip was updated. Check the order and save again.')
}

/**
 * 410: a slip saved on a retired artwork or HTML template has no stored image, and its renderer
 * was removed after cutover (plan §4). Staging had every such image stored before the removal.
 */
export function legacySlipNotRendered() {
  return apiError(410, TemplateErrorCodes.SLIP_IMAGE_MISSING, 'This slip\'s image is no longer available.')
}
