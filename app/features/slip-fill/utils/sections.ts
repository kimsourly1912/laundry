import { INTAKE_ITEMS } from '#shared/html-slip/items'
import type { IntakeGroup } from '#shared/html-slip/items'
import type { SlipDesign, SlipElement } from '#shared/contracts/slip-design'
import type { SlipFill } from '#shared/slip/values'
import { fillSteps } from './fill'
import type { FillStep } from './fill'

/**
 * The owner's form in counter order (D53): who the customer is, the laundry by catalog group, the
 * services, notes, then the total. Worked out from what a field is, so every published version
 * gets it: a catalog field's group, otherwise its type.
 */
export const FILL_SECTIONS = [
  'customer',
  'weight', 'tops', 'bottoms', 'formal', 'small', 'bedding', 'home', 'other',
  'otherItems', 'services', 'notes', 'total', 'more',
] as const
export type FillSectionId = typeof FILL_SECTIONS[number]

export interface FillSection {
  id: FillSectionId
  steps: FillStep[]
}

const groupOfItem = new Map(INTAKE_ITEMS.map(item => [item.key, item.group]))

function isWeight(element: SlipElement) {
  return element.type === 'number' && element.unit === 'kg'
}

function catalogSection(group: IntakeGroup): FillSectionId {
  if (group === 'services') return 'services'
  if (group === 'extras') return 'notes'
  return group
}

export function sectionOf(step: FillStep): FillSectionId {
  if (step.kind === 'phone') return 'customer'
  if (step.kind === 'amount') return 'total'
  if (step.kind === 'paid' || step.kind === 'choice') return 'more'
  const item = 'item' in step.element ? step.element.item : undefined
  const group = item ? groupOfItem.get(item) : undefined
  if (group) return catalogSection(group)
  if (step.kind === 'checkbox') return 'services'
  if (step.kind === 'textField') return 'customer'
  return isWeight(step.element) ? 'weight' : 'otherItems'
}

/** The design's fields by section, in counter order; within a section, the template's order. Empty sections are left out. */
export function fillSections(design: SlipDesign): FillSection[] {
  const steps = fillSteps(design)
  return FILL_SECTIONS
    .map(id => ({ id, steps: steps.filter(step => sectionOf(step) === id) }))
    .filter(section => section.steps.length)
}

/** Pieces and kilograms entered so far, for a section or the whole slip. */
export function fillTotals(steps: readonly FillStep[], fill: SlipFill) {
  let pieces = 0
  let kg = 0
  for (const step of steps) {
    if (step.kind !== 'number') continue
    const value = fill.values[step.key]
    if (typeof value !== 'number') continue
    if (isWeight(step.element)) kg += value
    else pieces += value
  }
  return { pieces, kg: Math.round(kg * 100) / 100 }
}

/** Whether the step is counted in pieces: shown as a tile. */
export function isCountStep(step: FillStep) {
  return step.kind === 'number' && !isWeight(step.element)
}
