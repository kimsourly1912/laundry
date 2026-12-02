import { describe, expect, it } from 'vitest'
import { convertMinor, rielOf, roundMinor, totalIn } from '../currency'

describe('riel and dollars at the shop\'s rate (D56)', () => {
  it('converts minor units both ways', () => {
    expect(convertMinor(4100, { from: 'KHR', to: 'USD', rate: 4100 })).toBe(100)
    expect(convertMinor(250, { from: 'USD', to: 'KHR', rate: 4000 })).toBe(10000)
    expect(convertMinor(1500, { from: 'KHR', to: 'KHR', rate: 4000 })).toBe(1500)
  })

  it('rounds riel to 100 and dollars to the cent, half up', () => {
    expect(roundMinor(14750, 'KHR')).toBe(14800)
    expect(roundMinor(14749, 'KHR')).toBe(14700)
    expect(roundMinor(365.85, 'USD')).toBe(366)
    expect(roundMinor(365.5, 'USD')).toBe(366)
  })

  it('a slip\'s total in either currency: its own as is, the other at its rate, none without one', () => {
    const riel = { amount: 15000, currency: 'KHR' as const, rate: 4100 }
    expect(totalIn('KHR', riel)).toBe(15000)
    expect(totalIn('USD', riel)).toBe(366) // $3.6585… → $3.66
    expect(totalIn('KHR', { amount: 366, currency: 'USD', rate: 4100 })).toBe(15000) // 15,006 → 15,000
    expect(totalIn('USD', { ...riel, rate: null })).toBeNull()
    expect(totalIn('KHR', { ...riel, amount: null })).toBeNull()
  })

  it('a dollar amount\'s riel figure at the platform\'s rate (D59), to the nearest 100 ៛; none without a rate or amount', () => {
    expect(rielOf(1250, 4100)).toBe(51300) // 51,250 → 51,300
    expect(rielOf(1249, 4100)).toBe(51200) // 51,209 → 51,200
    expect(rielOf(0, 4100)).toBe(0)
    expect(rielOf(1250, null)).toBeNull()
    expect(rielOf(1250, undefined)).toBeNull()
    expect(rielOf(null, 4100)).toBeNull()
  })
})
