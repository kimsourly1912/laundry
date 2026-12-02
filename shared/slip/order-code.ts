/**
 * The short code that names a saved slip (`K7M4Q`): written on the bag, read out, typed into the
 * Orders search. Five characters from 30 symbols (24.3 million codes), unique per shop. The alphabet
 * leaves out look-alikes (`0 O`, `1 I L`, `S`), so a code survives
 * handwriting and a phone call.
 */
export const ORDER_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRTUVWXYZ'
export const ORDER_CODE_LENGTH = 5

const CODE_PATTERN = new RegExp(`^[${ORDER_CODE_ALPHABET}]{${ORDER_CODE_LENGTH}}$`)

/** What a person typed as a code (`#k7m4q`, ` K7M4Q `) in its stored form, or `undefined` when it can't be a code. */
export function parseOrderCode(text: string): string | undefined {
  const code = text.trim().replace(/^#/, '').toUpperCase()
  return CODE_PATTERN.test(code) ? code : undefined
}
