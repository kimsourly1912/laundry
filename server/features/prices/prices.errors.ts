import { notFound, versionConflict } from '#server/utils/errors'

/** A key the shop's active slip doesn't price answers like a missing one. */
export function priceItemNotFound() {
  return notFound('The item')
}

export function pricesChanged() {
  return versionConflict('These prices')
}
