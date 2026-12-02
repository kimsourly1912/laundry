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
const total = (values: Record<string, number | boolean | string>, prices: Record<string, number>) =>
  slipTotal({ fields, prices: new Map(Object.entries(prices)), values })

describe('slipTotal (D56, in dollars: D59)', () => {
  it('adds kg × price, pieces × price and a ticked service once, in cents', () => {
    const result = total({ wash_kg: 2.5, shirt_count: 3, express: true, note: 'x' }, { wash_kg: 150, shirt: 200, express: 500 })
    expect(result.lines.map(line => [line.key, line.quantity, line.unitPrice])).toEqual([['wash_kg', 2.5, 150], ['shirt', 3, 200], ['express', 1, 500]])
    expect(result.amount).toBe(1475) // $3.75 + $6.00 + $5.00
  })

  it('rounds once to the cent, half up, without floating-point drift', () => {
    expect(total({ wash_kg: 2.33 }, { wash_kg: 150 }).amount).toBe(350) // 349.5 cents → 350
    expect(total({ wash_kg: 2.32 }, { wash_kg: 150 }).amount).toBe(348)
    expect(total({ wash_kg: 0.1, shirt_count: 1 }, { wash_kg: 3, shirt: 100 }).amount).toBe(100) // 0.3 + 100
  })

  it('leaves out an entered item with no price and names it; blank, zero and unticked count for nothing', () => {
    const result = total({ shirt_count: 2, rug: 1, wash_kg: 0, express: false }, { shirt: 200 })
    expect(result).toEqual({ lines: [{ key: 'shirt', label: 'Shirt', unit: 'piece', quantity: 2, unitPrice: 200 }], unpriced: [{ key: 'rug', label: 'Rug' }], amount: 400 })
  })

  it('no total when nothing priced was entered', () => {
    expect(total({}, { shirt: 200 }).amount).toBeNull()
    expect(total({ rug: 2 }, {})).toMatchObject({ amount: null, unpriced: [{ key: 'rug' }] })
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
