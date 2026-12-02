import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { PRICE_ITEMS_MAX, savePricesSchema } from '#shared/contracts/prices'
import { pricedItems } from '../pricing'

describe('pricedItems (D56)', () => {
  it('prices counts per piece, weights per kg, services flat; never text, phone or total', () => {
    expect(pricedItems([
      { key: 'name', label: 'Name', type: 'text', required: false },
      { key: 'shirt_count', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
      { key: 'wash_kg', label: 'Wash', type: 'weight', required: false, catalogKey: 'wash_kg' },
      { key: 'express', label: 'Express', type: 'checkbox', required: false },
      { key: 'tel', label: 'Phone', type: 'phone', required: false },
      { key: 'total', label: 'Total', type: 'money', required: false },
    ])).toEqual([
      { key: 'shirt', label: 'Shirt', unit: 'piece', fieldKeys: ['shirt_count'] },
      { key: 'wash_kg', label: 'Wash', unit: 'kg', fieldKeys: ['wash_kg'] },
      { key: 'express', label: 'Express', unit: 'flat', fieldKeys: ['express'] },
    ])
  })

  it('lists a catalog key once for two fields in the same unit; a clash in another unit stays unpriced', () => {
    expect(pricedItems([
      { key: 'shirt_count', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
      { key: 'shirt_more', label: 'More shirts', type: 'whole_number', required: false, catalogKey: 'shirt' },
      { key: 'shirt_kg', label: 'Shirts (kg)', type: 'weight', required: false, catalogKey: 'shirt' },
    ])).toEqual([{ key: 'shirt', label: 'Shirt', unit: 'piece', fieldKeys: ['shirt_count', 'shirt_more'] }])
  })
})

describe('savePricesSchema', () => {
  const row = (key: string) => ({ key, amount: 100, version: null })
  it('takes amounts in minor units at a version, or null to clear', () => {
    expect(v.safeParse(savePricesSchema, { items: [row('shirt'), { key: 'wash_kg', amount: null, version: 3 }] }).success).toBe(true)
  })

  it.each([
    ['no rows', { items: [] }],
    ['an item twice', { items: [row('shirt'), row('shirt')] }],
    ['more rows than a template has fields', { items: Array.from({ length: PRICE_ITEMS_MAX + 1 }, (_, i) => row(`item${i}`)) }],
    ['a negative amount', { items: [{ key: 'shirt', amount: -1, version: null }] }],
    ['a fraction of a minor unit', { items: [{ key: 'shirt', amount: 1.5, version: null }] }],
    ['a malformed key', { items: [row('Shirt!')] }],
  ])('refuses %s', (_case, body) => {
    expect(v.safeParse(savePricesSchema, body).success).toBe(false)
  })
})
