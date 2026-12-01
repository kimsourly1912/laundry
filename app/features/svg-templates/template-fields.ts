import { SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import type { SlipFill } from '#shared/slip/values'

/** Keys a field can never take: the printed system fields and the fill's own names. */
const RESERVED = [...SVG_SYSTEM_FIELDS, 'paid', 'constructor', 'prototype']

/** A field key suggested from its label (`Customer name` → `customer_name`), unique among `taken`. */
export function fieldKeyFromLabel(label: string, taken: readonly string[]) {
  const base = label.normalize('NFKD').toLowerCase().replace(/^[^a-z]+/, '').replace(/[^a-z0-9]+/g, '_').replace(/_+$/, '').slice(0, 32) || 'field'
  const used = new Set([...RESERVED, ...taken])
  let key = base
  let suffix = 2
  while (used.has(key)) key = base + '_' + suffix++
  return key
}

export function isReservedKey(key: string) {
  return RESERVED.includes(key)
}

/** Phone and total are one each per slip: the type is offered only while the slip has none. */
export function typeTaken(fields: readonly SvgSlipField[], type: SvgSlipField['type'], except?: number) {
  return (type === 'phone' || type === 'money') && fields.some((field, index) => index !== except && field.type === type)
}

/** Values that make every field visible in the Design preview. `text` is the sample text. */
export function sampleFill(fields: readonly SvgSlipField[], text: string): SlipFill {
  const fill: SlipFill = { values: {}, phone: '', amount: null, paid: false }
  const sample = { whole_number: 2, weight: 1.5, text, checkbox: true } as const
  for (const field of fields) {
    if (field.type === 'phone') fill.phone = '012345678'
    else if (field.type === 'money') fill.amount = 12000
    else fill.values[field.key] = sample[field.type]
  }
  return fill
}
