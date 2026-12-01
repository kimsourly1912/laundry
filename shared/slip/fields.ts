import type { ElementOf, SlipDesign, SlipElement } from '#shared/contracts/slip-design'
import { PAID_KEY } from '#shared/contracts/slip-design'

/**
 * What a slip's fields mean: which elements the owner fills, in which order, and how numbers and
 * dates are written. Shared by the owner's form, the server's check of a slip's values and the SVG
 * builder.
 */

/** Fields the owner fills one by one (Order No. and the date are the server's). */
export const OWNER_FIELD_TYPES = ['number', 'textField', 'checkbox', 'phone', 'amount'] as const
export type OwnerFieldType = typeof OWNER_FIELD_TYPES[number]
export type OwnerField = ElementOf<OwnerFieldType>

export function isOwnerField(element: SlipElement): element is OwnerField {
  return (OWNER_FIELD_TYPES as readonly string[]).includes(element.type)
}

/**
 * The keys the owner fills, in the design's fill order (plan §5.3.4): its owner fields, its choice
 * groups, and `paid` when it has a Paid / Not paid spot. Keys in `fillOrder` that no longer exist
 * are skipped; fields missing from it go last, in layer order.
 */
export function fillOrderOf(design: SlipDesign): string[] {
  const keys = new Set<string>()
  for (const element of design.elements) {
    if (isOwnerField(element)) keys.add(element.id)
    else if (element.type === 'option') keys.add(element.group)
    else if (element.type === 'paid') keys.add(PAID_KEY)
  }
  const ordered = design.fillOrder.filter(key => keys.has(key))
  const seen = new Set(ordered)
  return [...new Set([...ordered, ...[...keys].filter(key => !seen.has(key))])]
}

/** `2.5` with at most `decimals` places, no trailing zeros, Latin digits (i18n.md → Digits). */
export function formatNumber(value: number, decimals: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals, useGrouping: false }).format(value)
}

/** `17/11/2026` from the shop's day `2026-11-17` (plan §5.3.3). */
export function formatSlipDate(date: string): string {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}
