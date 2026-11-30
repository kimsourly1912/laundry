import * as v from 'valibot'
import { idSchema, nameSchema, pageQuerySchema, versionSchema } from './common'

export const SVG_FIELD_TYPES = ['whole_number', 'weight', 'text', 'checkbox', 'phone', 'money'] as const
export const SVG_SYSTEM_FIELDS = ['shop_name', 'slip_number', 'slip_date'] as const
export const SVG_SOURCE_MAX = 64 * 1024

const fieldKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9_]{0,39}$/, 'Use a letter followed by letters, numbers or underscores'))
const field = v.strictObject({
  key: fieldKey,
  label: nameSchema(60, 'Field label'),
  type: v.picklist(SVG_FIELD_TYPES),
  required: v.boolean(),
  catalogKey: v.optional(fieldKey),
})
export type SvgSlipField = v.InferOutput<typeof field>

export function fieldSchemaProblem(fields: readonly SvgSlipField[]) {
  if (new Set(fields.map(field => field.key)).size !== fields.length) return 'duplicate'
  if (fields.some(field => [...SVG_SYSTEM_FIELDS, 'paid', 'constructor', 'prototype'].includes(field.key))) return 'reserved'
  if (fields.filter(field => field.type === 'phone').length > 1 || fields.filter(field => field.type === 'money').length > 1) return 'standard'
}

const entries = {
  name: nameSchema(80, 'Template name'),
  fields: v.pipe(v.array(field), v.maxLength(60), v.check(items => !fieldSchemaProblem(items), 'Field keys must be unique and available. Use at most one phone field and one total.')),
  svg: v.pipe(v.string(), v.maxLength(SVG_SOURCE_MAX)),
}
export const createSvgTemplateSchema = v.strictObject(entries)
export const updateSvgTemplateSchema = v.strictObject({ ...entries, version: versionSchema })
export const publishSvgTemplateSchema = v.strictObject({ version: versionSchema })
export const svgTemplateListQuerySchema = v.object(pageQuerySchema)
export const activateSvgTemplateSchema = v.strictObject({ versionId: idSchema, activeVersionId: v.nullable(idSchema) })

export type SvgTemplateDraft = v.InferOutput<typeof createSvgTemplateSchema>
export interface SvgTemplateVersion {
  id: string
  number: number
}
export interface SvgTemplateListItem {
  id: string
  name: string
  published: SvgTemplateVersion | null
}
export interface SvgTemplateDetail extends SvgTemplateListItem, SvgTemplateDraft {
  version: number
}
export interface ActiveSvgTemplate extends SvgTemplateVersion {
  name: string
}
