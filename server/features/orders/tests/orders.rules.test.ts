import { describe, expect, it } from 'vitest'
import { newOrderCode, parseOrderSearch } from '#server/features/orders/orders.rules'
import { ORDER_CODE_ALPHABET, ORDER_CODE_LENGTH } from '#shared/slip/order-code'

describe('parseOrderSearch (plan §3: by slip code or phone)', () => {
  it('reads a phone as typed in Cambodia, a code with or without #, in any case, and nothing else', () => {
    expect(parseOrderSearch('012 345 678')).toEqual({ phone: '012 345 678' })
    expect(parseOrderSearch('K7M4Q')).toEqual({ code: 'K7M4Q' })
    expect(parseOrderSearch(' #k7m4q ')).toEqual({ code: 'K7M4Q' })
    expect(parseOrderSearch('12')).toEqual({ phone: '12' })
    expect(parseOrderSearch('0')).toEqual({ phone: '0' })
    // Look-alikes are not in the alphabet, so a typo never reads as another slip.
    expect(parseOrderSearch('K7M40')).toEqual({ phone: 'K7M40' })
    expect(parseOrderSearch('  ')).toEqual({ none: true })
    expect(parseOrderSearch('1234567890123')).toEqual({ phone: '1234567890123' })
  })
})

describe('newOrderCode', () => {
  it('is five symbols of the alphabet, with no look-alikes, and varies', () => {
    const codes = new Set(Array.from({ length: 500 }, () => newOrderCode()))
    expect(codes.size).toBeGreaterThan(490)
    for (const code of codes) {
      expect(code).toHaveLength(ORDER_CODE_LENGTH)
      expect([...code].every(symbol => ORDER_CODE_ALPHABET.includes(symbol))).toBe(true)
    }
    expect(ORDER_CODE_ALPHABET).toHaveLength(30)
    expect(ORDER_CODE_ALPHABET).not.toMatch(/[01ILOS]/)
  })
})
