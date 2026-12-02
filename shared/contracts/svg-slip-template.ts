import * as v from 'valibot'
import { idSchema, nameSchema, pageQuerySchema, versionSchema } from './common'

export const SVG_FIELD_TYPES = ['whole_number', 'weight', 'text', 'checkbox', 'phone', 'money'] as const
/** Values the app fills, never the owner: the shop's profile (D56), the slip's number and date, its total in each currency. */
export const SVG_SYSTEM_FIELDS = ['shop_name', 'shop_phone', 'shop_phone_2', 'shop_address', 'shop_contact', 'shop_note', 'slip_number', 'slip_date', 'total_khr', 'total_usd'] as const
export type SvgAppValue = typeof SVG_SYSTEM_FIELDS[number]
/** The total in each currency prints the slip's Total: only a template with a Total field chooses them. */
export const SVG_TOTAL_VALUES: readonly SvgAppValue[] = ['total_khr', 'total_usd']
/**
 * The app values a template prints (D57), each once: the platform's choice, saved with the fields.
 * The SVG has a binding for each chosen one and none for the others; the AI prompt offers only these.
 */
export const svgAppValuesSchema = v.pipe(
  v.array(v.picklist(SVG_SYSTEM_FIELDS)),
  v.check(items => new Set(items).size === items.length, 'Choose each app value once.'),
)
/**
 * The SVG source's size, in UTF-8 bytes (a Khmer letter is 3): room for detailed vector artwork,
 * since a template draws no images. Each version stores it in a D1 row (2 MB at most).
 */
export const SVG_SOURCE_MAX = 256 * 1024
/**
 * A template save's JSON body (`POST` / `PATCH /api/platform/slip-templates`): the SVG, escaped
 * (every `"` becomes `\"`), and up to 60 fields with Khmer labels. The Worker allows the same
 * (`workerBodyLimit`).
 */
export const SLIP_TEMPLATE_BODY_MAX = 2 * SVG_SOURCE_MAX

/** The UTF-8 size of `text`, as the server stores and counts it. */
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}

/** A field's key: what its `data-field` binding and the saved values use. */
export const svgFieldKeySchema = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9_]{0,39}$/, 'Use a letter followed by letters, numbers or underscores'))
const field = v.pipe(
  v.strictObject({
    key: svgFieldKeySchema,
    label: nameSchema(60, 'Field label'),
    type: v.picklist(SVG_FIELD_TYPES),
    required: v.boolean(),
    catalogKey: v.optional(svgFieldKeySchema),
  }),
  // A required checkbox would have to be ticked on every slip (D51).
  v.check(item => !(item.type === 'checkbox' && item.required), 'A checkbox can’t be required'),
)
export type SvgSlipField = v.InferOutput<typeof field>

export function fieldSchemaProblem(fields: readonly SvgSlipField[]) {
  if (new Set(fields.map(field => field.key)).size !== fields.length) return 'duplicate'
  if (fields.some(field => [...SVG_SYSTEM_FIELDS, 'paid', 'constructor', 'prototype'].includes(field.key))) return 'reserved'
  if (fields.filter(field => field.type === 'phone').length > 1 || fields.filter(field => field.type === 'money').length > 1) return 'standard'
}

const entries = {
  name: nameSchema(80, 'Template name'),
  fields: v.pipe(v.array(field), v.maxLength(60), v.check(items => !fieldSchemaProblem(items), 'Field keys must be unique and available. Use at most one phone field and one total.')),
  appValues: svgAppValuesSchema,
  svg: v.pipe(v.string(), v.check(text => byteLength(text) <= SVG_SOURCE_MAX, `At most ${SVG_SOURCE_MAX / 1024} KB of SVG`)),
}
/** A total in ៛ or $ needs the Total field it prints. */
function totalsHaveTotal(input: { fields: readonly SvgSlipField[], appValues: readonly SvgAppValue[] }) {
  return !input.appValues.some(value => SVG_TOTAL_VALUES.includes(value)) || input.fields.some(item => item.type === 'money')
}
const TOTALS_NEED_TOTAL = 'Add a Total field to print the total in ៛ or $.'
export const createSvgTemplateSchema = v.pipe(
  v.strictObject(entries),
  v.forward(v.partialCheck([['fields'], ['appValues']], totalsHaveTotal, TOTALS_NEED_TOTAL), ['appValues']),
)
export const updateSvgTemplateSchema = v.pipe(
  v.strictObject({ ...entries, version: versionSchema }),
  v.forward(v.partialCheck([['fields'], ['appValues']], totalsHaveTotal, TOTALS_NEED_TOTAL), ['appValues']),
)
export const publishSvgTemplateSchema = v.strictObject({ version: versionSchema })
export const svgTemplateListQuerySchema = v.object(pageQuerySchema)
export const activateSvgTemplateSchema = v.strictObject({ versionId: idSchema, activeVersionId: v.nullable(idSchema) })
/**
 * Moves shops to one version in one write (D52). Each shop says the version it was read on: a shop
 * changed meanwhile stops the whole move (409).
 */
export const moveShopsSchema = v.strictObject({
  shops: v.pipe(
    v.array(v.strictObject({ shopId: idSchema, activeVersionId: idSchema })),
    v.minLength(1),
    v.maxLength(100),
    v.check(items => new Set(items.map(item => item.shopId)).size === items.length, 'List each shop once.'),
  ),
})
/** `?shopIds=a,b`: the slip template of each listed shop (the Shops list's page). */
export const shopSlipStatusQuerySchema = v.object({
  shopIds: v.pipe(v.string(), v.transform(text => text.split(',').filter(Boolean)), v.array(idSchema), v.maxLength(100)),
})

export type SvgTemplateDraft = v.InferOutput<typeof createSvgTemplateSchema>
export interface SvgTemplateVersion {
  id: string
  number: number
}
export interface SvgTemplateListItem {
  id: string
  name: string
  published: SvgTemplateVersion | null
  /** The saved fields or SVG differ from the latest published version (always true before the first). */
  unpublishedChanges: boolean
}
export interface SvgTemplateDetail extends SvgTemplateListItem, SvgTemplateDraft {
  version: number
}
/** A shop's active version, and its template's latest (a newer one is ready to activate). */
export interface ActiveSvgTemplate extends SvgTemplateVersion {
  templateId: string
  name: string
  latest: SvgTemplateVersion
}
export interface SvgVersionShop {
  id: string
  name: string
}
/** One published version of a template and the shops that use it (D52). */
export interface SvgTemplateVersionItem extends SvgTemplateVersion {
  /** ISO 8601. */
  publishedAt: string
  shops: SvgVersionShop[]
}
/** What a version froze: its fields, app values and SVG, read-only. */
export interface SvgTemplateVersionDetail extends SvgTemplateVersion {
  templateId: string
  publishedAt: string
  fields: SvgSlipField[]
  appValues: SvgAppValue[]
  svg: string
}
export interface ShopSlipStatus extends ActiveSvgTemplate {
  shopId: string
}
