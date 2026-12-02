import { blankDesign } from '#shared/contracts/slip-design'
import type { SlipDesign } from '#shared/contracts/slip-design'
import { SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import type { SvgAppValue, SvgSlipField, SvgTemplateDraft } from '#shared/contracts/svg-slip-template'
import { createElement } from './elements'
import { inspectNativeSvg } from './native-svg'

/** Uses the counter's existing validation and its standard phone and amount columns. */
export function svgTemplateDesign(input: SvgTemplateDraft, size?: { width: number, height: number }): SlipDesign {
  const elements = input.fields.map((field) => {
    const { key: id, label, required, catalogKey: item } = field
    const base = { label, required }
    switch (field.type) {
      case 'whole_number': return createElement('number', { id }, { ...base, item, min: 0, max: 999 })
      case 'weight': return createElement('number', { id }, { ...base, item, unit: 'kg', decimals: 2, min: 0, max: 100 })
      case 'text': return createElement('textField', { id }, { ...base, item })
      case 'checkbox': return createElement('checkbox', { id }, { ...base, item })
      case 'phone': return createElement('phone', { id }, base)
      case 'money': return createElement('amount', { id }, base)
    }
  })
  return { ...blankDesign(size?.width ?? 800, size?.height ?? 560), svgSource: input.svg, appValues: input.appValues, elements, fillOrder: elements.map(element => element.id) }
}

/**
 * The app values a design prints (D57): its saved choice, or for a design saved before D57, the app
 * bindings its SVG has, in the order the app lists them.
 */
export function svgAppValuesOf(design: SlipDesign): SvgAppValue[] {
  if (design.appValues) return [...design.appValues]
  const drawing = design.svgSource === undefined ? undefined : inspectNativeSvg({ source: design.svgSource, fields: svgTemplateFields(design) }).drawing
  const bound = new Set(drawing?.parts.flatMap(part => typeof part === 'string' || !part.field ? [] : [part.field]))
  return SVG_SYSTEM_FIELDS.filter(value => bound.has(value))
}

export function svgTemplateFields(design: SlipDesign): SvgSlipField[] {
  return design.elements.flatMap((element): SvgSlipField[] => {
    const key = element.id
    switch (element.type) {
      case 'number': return [{ key, label: element.label, required: element.required, type: element.unit === 'kg' ? 'weight' : 'whole_number', catalogKey: element.item }]
      case 'textField': return [{ key, label: element.label, required: element.required, type: 'text', catalogKey: element.item }]
      case 'checkbox': return [{ key, label: element.label, required: element.required, type: 'checkbox', catalogKey: element.item }]
      case 'phone': return [{ key, label: element.label, required: element.required, type: 'phone' }]
      case 'amount': return [{ key, label: element.label, required: element.required, type: 'money' }]
      default: return []
    }
  })
}
