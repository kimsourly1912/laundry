import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import type { PriceList } from '#shared/contracts/prices'
import { savePricesSchema } from '#shared/contracts/prices'
import { pricesFormSchema, toPricesForm, toSavePricesRequest } from '../schemas/prices-form'

const t = (key: string) => key
const riel: PriceList = {
  currency: 'KHR',
  items: [
    { key: 'wash_kg', label: 'Wash', unit: 'kg', amount: 1500, version: 2 },
    { key: 'shirt', label: 'Shirt', unit: 'piece', amount: null, version: null },
    { key: 'express', label: 'Express', unit: 'flat', amount: 5000, version: 1 },
  ],
}

describe('the Prices form (D56)', () => {
  it('opens the saved prices as typed, no price as blank', () => {
    expect(toPricesForm(riel)).toEqual({ wash_kg: '1500', shirt: '', express: '5000' })
    expect(toPricesForm({ currency: 'USD', items: [{ key: 'shirt', label: 'Shirt', unit: 'piece', amount: 150, version: 1 }] })).toEqual({ shirt: '1.50' })
  })

  it('sends only the changed rows, each at its version; a cleared one as null; a body the contract accepts', () => {
    const request = toSavePricesRequest({ wash_kg: '1,500', shirt: '2000', express: '' }, riel)
    expect(request).toEqual({ items: [{ key: 'shirt', amount: 2000, version: null }, { key: 'express', amount: null, version: 1 }] })
    expect(v.safeParse(savePricesSchema, request).success).toBe(true)
  })

  it('sends nothing when nothing changed', () => {
    expect(toSavePricesRequest(toPricesForm(riel), riel)).toBeNull()
  })

  it.each([
    ['KHR', '1500.5'],
    ['KHR', 'abc'],
    ['USD', '1.505'],
    ['KHR', '9999999999'],
  ] as const)('refuses %s %s', (currency, text) => {
    expect(v.safeParse(pricesFormSchema(t, currency), { shirt: text }).success).toBe(false)
  })

  it('accepts blank and amounts with separators', () => {
    expect(v.safeParse(pricesFormSchema(t, 'KHR'), { shirt: '', wash_kg: ' 2,500 ' }).success).toBe(true)
    expect(v.safeParse(pricesFormSchema(t, 'USD'), { shirt: '1.5' }).success).toBe(true)
  })
})
