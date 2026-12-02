import { ORDER_CODE_ALPHABET, ORDER_CODE_LENGTH, parseOrderCode } from '#shared/slip/order-code'

/** What the Orders search box asks for: an exact phone, an exact slip code, or nothing that can match. */
export type OrderSearch = { phone: string } | { code: string } | { none: true }

/** `K7M4Q` and `#k7m4q` are a slip code; `012 345 678` and `+855 12 345 678` a phone; anything else matches nothing. */
export function parseOrderSearch(text: string): OrderSearch {
  const typed = text.trim()
  const code = parseOrderCode(typed)
  if (code) return { code }
  return typed ? { phone: typed } : { none: true }
}

/**
 * A new random slip code from the secure random source. Bytes at or above the largest multiple of
 * the alphabet's size are skipped, so every symbol is equally likely. Unique per shop only together
 * with the `(shop_id, code)` index: the service saves again with a new code when that index refuses.
 */
export function newOrderCode(): string {
  const limit = 256 - (256 % ORDER_CODE_ALPHABET.length)
  let code = ''
  while (code.length < ORDER_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(ORDER_CODE_LENGTH * 2))) {
      if (byte < limit && code.length < ORDER_CODE_LENGTH) code += ORDER_CODE_ALPHABET[byte % ORDER_CODE_ALPHABET.length]
    }
  }
  return code
}
