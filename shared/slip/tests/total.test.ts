import { describe, expect, it } from 'vitest'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { slipTotal, unpricedFieldKeys } from '../total'

const fields: SvgSlipField[] = [
  { key: 'wash_kg', label: 'Wash', type: 'weight', required: false, catalogKey: 'wash_kg' },
  { key: 'shirt_count', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
  { key: 'rug', label: 'Rug', type: 'whole_number', required: false },
  { key: 'express', label: 'Express', type: 'checkbox', required: false },
  { key: 'note', label: 'Note', type: 'text', required: false },
]
const total = (values: Record<string, number | boolean | string>, prices: Record<string, number>, currency: 'KHR' | 'USD' = 'KHR') =>
  slipTotal({ fields, prices: new Map(Object.entries(prices)), values, currency })

describe('slipTotal (D56)', () => {
  it('adds kg × price, pieces × price and a ticked service once', () => {
    const result = total({ wash_kg: 2.5, shirt_count: 3, express: true, note: 'x' }, { wash_kg: 1500, shirt: 2000, express: 5000 })
    expect(result.lines.map(line => [line.key, line.quantity, line.unitPrice])).toEqual([['wash_kg', 2.5, 1500], ['shirt', 3, 2000], ['express', 1, 5000]])
    expect(result.amount).toBe(14800) // 3,750 + 6,000 + 5,000 = 14,750 → 14,800
  })

  it('rounds riel once, to the nearest 100, half up', () => {
    expect(total({ wash_kg: 0.3 }, { wash_kg: 1500 }).amount).toBe(500) // 450 → 500
    expect(total({ wash_kg: 0.29 }, { wash_kg: 1500 }).amount).toBe(400) // 435 → 400
    expect(total({ shirt_count: 1 }, { shirt: 2049 }).amount).toBe(2000)
  })

  it('rounds dollars to the cent without floating-point drift', () => {
    expect(total({ wash_kg: 2.33 }, { wash_kg: 150 }, 'USD').amount).toBe(350) // 349.5 cents → 350
    expect(total({ wash_kg: 0.1, shirt_count: 1 }, { wash_kg: 3, shirt: 100 }, 'USD').amount).toBe(100) // 0.3 + 100
  })

  it('leaves out an entered item with no price and names it; blank, zero and unticked count for nothing', () => {
    const result = total({ shirt_count: 2, rug: 1, wash_kg: 0, express: false }, { shirt: 2000 })
    expect(result).toEqual({ lines: [{ key: 'shirt', label: 'Shirt', unit: 'piece', quantity: 2, unitPrice: 2000 }], unpriced: [{ key: 'rug', label: 'Rug' }], amount: 4000 })
  })

  it('no total when nothing priced was entered', () => {
    expect(total({}, { shirt: 2000 }).amount).toBeNull()
    expect(total({ rug: 2 }, {})).toMatchObject({ amount: null, unpriced: [{ key: 'rug' }] })
  })

  it('a slip in the other currency converts the sum at the rate, then rounds once', () => {
    const values = { wash_kg: 2.5, shirt_count: 3 } // 9,750 ៛
    const prices = new Map([['wash_kg', 1500], ['shirt', 2000]])
    expect(slipTotal({ fields, prices, values, currency: 'USD', priceCurrency: 'KHR', rate: 4100 }).amount).toBe(238) // $2.378… → $2.38
    expect(slipTotal({ fields, prices: new Map([['shirt', 150]]), values: { shirt_count: 3 }, currency: 'KHR', priceCurrency: 'USD', rate: 4100 }).amount).toBe(18500) // $4.50 = 18,450 ៛
  })

  it('no calculated total in the other currency without a rate; the lines still show what was priced', () => {
    const result = slipTotal({ fields, prices: new Map([['shirt', 2000]]), values: { shirt_count: 1 }, currency: 'USD', priceCurrency: 'KHR' })
    expect(result).toMatchObject({ amount: null, lines: [{ key: 'shirt', unitPrice: 2000 }] })
  })
})

describe('unpricedFieldKeys (D56)', () => {
  const unpriced = (values: Record<string, number | boolean | string>, prices: Record<string, number>, list = fields) =>
    [...unpricedFieldKeys({ fields: list, prices: new Map(Object.entries(prices)), values })]

  it('marks each entered count, weight and ticked service without a price, by its field key', () => {
    expect(unpriced({ wash_kg: 1.5, shirt_count: 2, rug: 1, express: true, note: 'x' }, { wash_kg: 1500 })).toEqual(['shirt_count', 'rug', 'express'])
  })

  it('never marks a blank, zero or unticked field, a priced one, or text', () => {
    expect(unpriced({ shirt_count: 0, express: false, note: 'x' }, {})).toEqual([])
    expect(unpriced({ shirt_count: 2, express: true }, { shirt: 2000, express: 5000 })).toEqual([])
  })

  it('looks a catalog field up by its catalog key; two fields of one item are marked by their own values', () => {
    const shared: SvgSlipField[] = [
      { key: 'shirt_a', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
      { key: 'shirt_b', label: 'Shirt (back)', type: 'whole_number', required: false, catalogKey: 'shirt' },
    ]
    expect(unpriced({ shirt_a: 1 }, { shirt_a: 1000 }, shared)).toEqual(['shirt_a'])
    expect(unpriced({ shirt_a: 1 }, { shirt: 1000 }, shared)).toEqual([])
  })
})
