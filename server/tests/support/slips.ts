import type { SlipDesign } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { svgTemplateDesign } from '#shared/slip/svg-template-design'
import { slipTemplateActivations, templates, templateVersions } from '#server/features/templates/templates.schema'
import { orders } from '#server/features/orders/orders.schema'
import { newOrderCode } from '#server/features/orders/orders.rules'
import type { Db } from '#server/utils/batch'
import { newId } from '#server/utils/ids'

/**
 * Templates and orders written straight into the tables, for tests of the tables and of features
 * that point at saved slips (orders, Telegram, the outbox). The template editor has its own
 * service; these helpers only make valid rows.
 */

let templateCount = 0

/** A counter slip like a shop's paper one: a name, shirt and pants counts (shirts required), a service tick, phone and total. */
export const COUNTER_FIELDS: SvgSlipField[] = [
  { key: 'name', label: 'Customer', type: 'text', required: false },
  { key: 'shirt', label: 'Shirt', type: 'whole_number', required: true },
  { key: 'pants', label: 'Pants', type: 'whole_number', required: false },
  { key: 'wash', label: 'Wash + iron', type: 'checkbox', required: false },
  { key: 'tel', label: 'Phone', type: 'phone', required: false },
  { key: 'total', label: 'Total', type: 'money', required: false },
]

/** The counter slip's SVG: every field bound once, with the shop name, number and date. */
export function counterSvg(options: { width?: number } = {}): string {
  const { width = 800 } = options
  const row = (y: number, key: string) => `<text x="40" y="${y}" font-size="24">${key}</text><text x="300" y="${y}" font-size="24" data-field="${key}"></text>`
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 560">`,
    `<rect x="10" y="10" width="${width - 20}" height="540" fill="white" stroke="#111827"/>`,
    '<text x="40" y="60" font-size="32" font-weight="700" data-field="shop_name"></text>',
    '<text x="600" y="60" font-size="24" data-field="slip_number"></text>',
    '<text x="600" y="100" font-size="24" data-field="slip_date"></text>',
    ...COUNTER_FIELDS.map((field, i) => row(160 + i * 60, field.key)),
    '</svg>',
  ].join('')
}

/** The counter slip as the editor stores it (D49). */
export function counterDesign(options: { width?: number } = {}): SlipDesign {
  return svgTemplateDesign({ name: 'Counter', fields: COUNTER_FIELDS, appValues: ['shop_name', 'slip_number', 'slip_date'], svg: counterSvg(options) })
}

/** A published template with version 1 (the counter slip unless a design is given), made by `userId`. */
export async function createTestTemplate(db: Db, userId: string, options: { design?: SlipDesign, name?: string } = {}) {
  const { design = counterDesign(), name = `Template ${++templateCount}` } = options
  const templateId = newId()
  const versionId = newId()
  await db.batch([
    db.insert(templates).values({ id: templateId, name, status: 'published', design, createdBy: userId }),
    db.insert(templateVersions).values({ id: versionId, templateId, number: 1, design, createdBy: userId }),
  ])
  return { templateId, versionId }
}

/** Publishes the template again: version `number` with `design`. */
export async function publishTestVersion(db: Db, version: { templateId: string, userId: string, number: number, design: SlipDesign }) {
  const { templateId, userId, number, design } = version
  const versionId = newId()
  await db.insert(templateVersions).values({ id: versionId, templateId, number, design, createdBy: userId })
  return { versionId }
}

/** Activates the version for the shop (D52), as the platform's shop page does. */
export async function activateTestTemplate(db: Db, activation: { shopId: string, versionId: string }) {
  const { shopId, versionId } = activation
  await db.insert(slipTemplateActivations).values({ shopId, versionId })
    .onConflictDoUpdate({ target: slipTemplateActivations.shopId, set: { versionId } })
}

let orderCount = 0

/** An open, unpaid order of the shop on the template version, made by `userId`. */
export async function createTestOrder(db: Db, order: { shopId: string, userId: string, versionId: string, number?: number, code?: string }) {
  const { shopId, userId, versionId, number = ++orderCount, code = newOrderCode() } = order
  const id = newId()
  await db.insert(orders).values({
    id,
    shopId,
    number,
    code,
    date: '2026-11-17',
    templateVersionId: versionId,
    values: {},
    shop: { name: 'Shop', phone: null, address: null, logoImageId: null, currency: 'KHR' },
    createdBy: userId,
  })
  return { orderId: id, number, code }
}
