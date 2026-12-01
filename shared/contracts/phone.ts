/**
 * Phone numbers are free-form digits: any country, any length up to 30, stored and shown as typed.
 * The only rule is "digits only"; there is no country check or reformatting.
 */

export const PHONE_MAX_LENGTH = 30

/** Drops every character that is not a digit — for the input's `update:model-value`. */
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '')
}

/** The trimmed digits when `text` is only digits, else `null`. */
export function toPhone(text: string): string | null {
  const phone = text.trim()
  return /^\d+$/.test(phone) && phone.length <= PHONE_MAX_LENGTH ? phone : null
}
