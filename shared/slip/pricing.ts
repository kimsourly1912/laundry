import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import type { PriceUnit } from '#shared/contracts/prices'

/**
 * What a slip can price (D56): a whole count per piece, a weight per kg, a ticked service as a flat
 * fee. A catalog field is priced under its catalog key, so the price carries across templates and
 * versions; a custom field under its own key. Text, phone and total are never priced.
 */

export interface PricedItem {
  /** The price's key: the field's catalog key, or its own key. */
  key: string
  /** The first field's label on this version. */
  label: string
  unit: PriceUnit
  /** The version's fields this price applies to, in fill order (two fields may share a catalog key). */
  fieldKeys: string[]
}

function unitOf(field: SvgSlipField): PriceUnit | undefined {
  switch (field.type) {
    case 'whole_number': return 'piece'
    case 'weight': return 'kg'
    case 'checkbox': return 'flat'
    default: return undefined
  }
}

/** The version's priced items in fill order, once per key. A key in two units keeps the first. */
export function pricedItems(fields: readonly SvgSlipField[]): PricedItem[] {
  const items = new Map<string, PricedItem>()
  for (const field of fields) {
    const unit = unitOf(field)
    if (!unit) continue
    const key = field.catalogKey ?? field.key
    const item = items.get(key)
    if (!item) items.set(key, { key, label: field.label, unit, fieldKeys: [field.key] })
    else if (item.unit === unit) item.fieldKeys.push(field.key)
  }
  return [...items.values()]
}
