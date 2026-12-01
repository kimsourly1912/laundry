import * as v from 'valibot'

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

/** An optional phone: blank is none (`null`); anything else must be digits only. */
export const optionalPhoneSchema = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(PHONE_MAX_LENGTH, 'At most 30 characters'),
  v.check(text => !text || toPhone(text) !== null, 'Digits only'),
  v.transform(text => text || null),
)
