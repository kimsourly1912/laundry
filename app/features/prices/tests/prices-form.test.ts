import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import type { PriceList } from '#shared/contracts/prices'
import { savePricesSchema } from '#shared/contracts/prices'
import { priceText, pricesFormSchema, toPricesForm, toSavePricesRequest } from '../schemas/prices-form'

const t = (key: string) => key
const list: PriceList = {
  items: [
    { key: 'wash_kg', label: 'Wash', unit: 'kg', amount: 150, version: 2 },
    { key: 'shirt', label: 'Shirt', unit: 'piece', amount: null, version: null },
    { key: 'express', label: 'Express', unit: 'flat', amount: 500, version: 1 },
  ],
}

describe('the Prices form (D56, dollars only: D59)', () => {
  it('opens the saved prices as dollars, no price as blank', () => {
    expect(toPricesForm(list)).toEqual({ wash_kg: '1.50', shirt: '', express: '5.00' })
  })

  it('sends only the changed rows in cents, each at its version; a cleared one as null; a body the contract accepts', () => {
    const request = toSavePricesRequest({ wash_kg: '1.5', shirt: '2', express: '' }, list)
    expect(request).toEqual({ items: [{ key: 'shirt', amount: 200, version: null }, { key: 'express', amount: null, version: 1 }] })
    expect(v.safeParse(savePricesSchema, request).success).toBe(true)
  })

  it('sends nothing when nothing changed', () => {
    expect(toSavePricesRequest(toPricesForm(list), list)).toBeNull()
  })

  it.each(['1.505', 'abc', '100.01', '9999999'])('refuses %s', (text) => {
    expect(v.safeParse(pricesFormSchema(t), { shirt: text }).success).toBe(false)
  })

  it('accepts blank and amounts up to $100.00', () => {
    expect(v.safeParse(pricesFormSchema(t), { shirt: '', wash_kg: ' 2.50 ' }).success).toBe(true)
    expect(v.safeParse(pricesFormSchema(t), { shirt: '1.5' }).success).toBe(true)
    expect(v.safeParse(pricesFormSchema(t), { shirt: '100.00' }).success).toBe(true)
  })

  it('the contract refuses a price over $100.00 (D59)', () => {
    expect(v.safeParse(savePricesSchema, { items: [{ key: 'shirt', amount: 10_001, version: null }] }).success).toBe(false)
  })
})

describe('priceText', () => {
  it('keeps digits and two decimals, padded when done', () => {
    expect(priceText('1.234')).toBe('1.23')
    expect(priceText('1.2.3x')).toBe('1.23')
    expect(priceText('1.')).toBe('1.')
    expect(priceText('007', true)).toBe('7.00')
    expect(priceText('1', true)).toBe('1.00')
    expect(priceText('1.5', true)).toBe('1.50')
    expect(priceText('.5', true)).toBe('0.50')
    expect(priceText('', true)).toBe('')
  })
})
