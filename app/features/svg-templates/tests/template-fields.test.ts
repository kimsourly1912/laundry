import { describe, expect, it } from 'vitest'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { fieldKeyFromLabel, sampleFill, typeTaken } from '../template-fields'

const field = (key: string, type: SvgSlipField['type']): SvgSlipField => ({ key, label: key, type, required: false })

describe('fieldKeyFromLabel', () => {
  it('makes a key from the label, unique and never a reserved one', () => {
    expect(fieldKeyFromLabel('Customer name', [])).toBe('customer_name')
    expect(fieldKeyFromLabel('Customer name', ['customer_name'])).toBe('customer_name_2')
    expect(fieldKeyFromLabel('Slip number', [])).toBe('slip_number_2')
    expect(fieldKeyFromLabel('ឈ្មោះ', [])).toBe('field')
  })
})

describe('typeTaken', () => {
  it('allows one phone and one total, except the field being edited', () => {
    const fields = [field('phone', 'phone'), field('shirt', 'whole_number')]
    expect(typeTaken(fields, 'phone')).toBe(true)
    expect(typeTaken(fields, 'phone', 0)).toBe(false)
    expect(typeTaken(fields, 'money')).toBe(false)
    expect(typeTaken(fields, 'whole_number')).toBe(false)
  })
})

describe('sampleFill', () => {
  it('gives every field a value for the Design preview', () => {
    const fill = sampleFill([field('shirt', 'whole_number'), field('kg', 'weight'), field('note', 'text'), field('wash', 'checkbox'), field('phone', 'phone'), field('total', 'money')], 'Sample')
    expect(fill).toEqual({ values: { shirt: 2, kg: 1.5, note: 'Sample', wash: true }, phone: '012345678', amount: 12000, paid: false })
  })
})
