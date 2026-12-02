import { describe, expect, it } from 'vitest'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { emptyFill } from '../utils/fill'
import { fillSections, fillTotals } from '../utils/sections'

const field = (key: string, type: SvgSlipField['type'], catalogKey?: string): SvgSlipField => ({ key, label: key, type, required: false, ...(catalogKey ? { catalogKey } : {}) })

// Template order is deliberately mixed: the form puts it in counter order.
const design = svgTemplateDesign({
  name: 'Test',
  appValues: [],
  svg: '',
  fields: [
    field('total', 'money'),
    field('note', 'text', 'note'),
    field('shirt_count', 'whole_number', 'shirt'),
    field('express', 'checkbox', 'express'),
    field('customer_name', 'text'),
    field('wash_kg', 'weight', 'wash_kg'),
    field('jeans_count', 'whole_number', 'jeans'),
    field('tshirt_count', 'whole_number', 'tshirt'),
    field('bags', 'whole_number'),
    field('fragile', 'checkbox'),
    field('phone', 'phone'),
  ],
})

describe('fillSections', () => {
  it('puts fields in counter order: customer, laundry by catalog group, services, notes, total', () => {
    expect(fillSections(design).map(section => `${section.id}: ${section.steps.map(step => step.key).join(', ')}`)).toEqual([
      'customer: customer_name, phone',
      'weight: wash_kg',
      'tops: shirt_count, tshirt_count',
      'bottoms: jeans_count',
      'otherItems: bags',
      'services: express, fragile',
      'notes: note',
      'total: total',
    ])
  })
})

describe('fillTotals', () => {
  it('adds up pieces and kilograms entered so far', () => {
    const steps = fillSections(design).flatMap(section => section.steps)
    const fill = { ...emptyFill(), values: { shirt_count: 2, tshirt_count: 3, bags: 1, wash_kg: 1.25, express: true } }
    expect(fillTotals(steps, fill)).toEqual({ pieces: 6, kg: 1.25 })
    expect(fillTotals(steps, emptyFill())).toEqual({ pieces: 0, kg: 0 })
  })
})
