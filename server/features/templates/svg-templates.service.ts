import type { InferOutput } from 'valibot'
import { toPage } from '#shared/contracts/common'
import type { PageQuery } from '#shared/contracts/common'
import type { ActiveSvgTemplate, SvgTemplateDetail, SvgTemplateDraft, activateSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import { inspectNativeSvg } from '#shared/slip/native-svg'
import { svgTemplateDesign, svgTemplateFields } from '#shared/slip/svg-template-design'
import type { PlatformActor } from '#server/features/identity'
import { auditStatement } from '#server/features/platform'
import type { Db } from '#server/utils/batch'
import { isUniqueViolation, requireOneChange, runBatch } from '#server/utils/batch'
import { apiError, notFound } from '#server/utils/errors'
import { newId } from '#server/utils/ids'
import { shopExists } from './attachments.repository'
import { activateSvgStatement, findActiveSvg, requireActiveSvg } from './svg-activations.repository'
import { nothingToPublish, templateChanged, templateNameTaken, templateNotFound } from './templates.errors'
import * as repo from './templates.repository'

async function loadSvgTemplate(db: Db, id: string) {
  const row = await repo.findTemplate(db, id)
  if (!row || row.design.svgSource === undefined || row.status === 'archived') throw templateNotFound()
  return { ...row, svg: row.design.svgSource }
}

function recordAudit(db: Db, options: { actor: PlatformActor, id: string, shopId?: string, action: string, now: Date, data?: Record<string, unknown> }) {
  const { actor, id, shopId, action, now, data } = options
  return auditStatement(db, { userId: actor.userId, requestId: actor.requestId, shopId: shopId ?? null }, { action, targetType: 'template', targetId: id, data }, now)
}

export async function listSvgTemplates(db: Db, query: PageQuery & { publishedOnly?: boolean }) {
  const { rows, total } = await repo.listSvgTemplateRows(db, query)
  const items = await Promise.all(rows.map(async ({ id, name }) => {
    const version = await repo.findLatestVersion(db, id)
    return { id, name, published: version ? { id: version.id, number: version.number } : null }
  }))
  return toPage(items, query, total)
}

export async function getSvgTemplate(db: Db, id: string): Promise<SvgTemplateDetail> {
  const row = await loadSvgTemplate(db, id)
  const latest = await repo.findLatestVersion(db, id)
  return {
    id: row.id,
    name: row.name,
    svg: row.svg,
    fields: svgTemplateFields(row.design),
    version: row.version,
    published: latest ? { id: latest.id, number: latest.number } : null,
  }
}

export async function createSvgTemplate(db: Db, actor: PlatformActor, input: SvgTemplateDraft) {
  const now = new Date()
  const id = newId()
  try {
    await db.batch([
      repo.insertTemplateStatement(db, { id, name: input.name, design: svgTemplateDesign(input), userId: actor.userId, now }),
      recordAudit(db, { actor, id, action: 'slip-template.create', now }),
    ])
  }
  catch (error) {
    if (isUniqueViolation(error)) throw templateNameTaken()
    throw error
  }
  return getSvgTemplate(db, id)
}

export async function updateSvgTemplate(db: Db, actor: PlatformActor, options: { id: string, input: SvgTemplateDraft & { version: number } }) {
  const { id, input } = options
  await loadSvgTemplate(db, id)
  const now = new Date()
  try {
    await runBatch(db, [
      repo.updateTemplateAtVersion(db, { id, version: input.version, now, set: { name: input.name, design: svgTemplateDesign(input) } }),
      requireOneChange(db),
      recordAudit(db, { actor, id, action: 'slip-template.update', now }),
    ], templateChanged)
  }
  catch (error) {
    if (isUniqueViolation(error)) throw templateNameTaken()
    throw error
  }
  return getSvgTemplate(db, id)
}

export async function publishSvgTemplate(db: Db, actor: PlatformActor, options: { id: string, version: number }) {
  const { id, version } = options
  const row = await loadSvgTemplate(db, id)
  if (row.version !== version) throw templateChanged()
  const fields = svgTemplateFields(row.design)
  const { drawing, issues } = inspectNativeSvg(row.svg, fields)
  if (!drawing || issues.length || !fields.length) {
    throw apiError(422, 'SLIP_SVG_INVALID', 'Check the SVG and field bindings before publishing.')
  }
  const design = svgTemplateDesign({ name: row.name, svg: row.svg, fields }, drawing)
  const latest = await repo.findLatestVersion(db, id)
  if (latest && JSON.stringify(latest.design) === JSON.stringify(design)) throw nothingToPublish(latest.number)
  const number = (latest?.number ?? 0) + 1
  const now = new Date()
  await runBatch(db, [
    repo.updateTemplateAtVersion(db, { id, version, now, set: { status: 'published' } }),
    requireOneChange(db),
    repo.insertVersionStatement(db, { id: newId(), templateId: id, number, design, userId: actor.userId, now }),
    recordAudit(db, { actor, id, action: 'slip-template.publish', now, data: { number } }),
  ], templateChanged)
  return getSvgTemplate(db, id)
}

export async function getShopActiveSvg(db: Db, shopId: string): Promise<ActiveSvgTemplate | null> {
  if (!await shopExists(db, shopId)) throw notFound('This shop')
  const row = await findActiveSvg(db, shopId)
  return row ? { id: row.id, name: row.name, number: row.number } : null
}

export async function activateSvgTemplate(db: Db, actor: PlatformActor, options: { shopId: string, input: InferOutput<typeof activateSvgTemplateSchema> }) {
  const { shopId, input } = options
  if (!await shopExists(db, shopId)) throw notFound('This shop')
  const [version] = await repo.findVersions(db, [input.versionId])
  if (!version || version.design.svgSource === undefined) throw templateNotFound()
  await loadSvgTemplate(db, version.templateId)
  const now = new Date()
  await runBatch(db, [
    requireActiveSvg(db, { shopId, versionId: input.activeVersionId }),
    activateSvgStatement(db, { shopId, versionId: version.id }),
    recordAudit(db, { actor, id: version.templateId, shopId, action: 'slip-template.activate', now, data: { versionId: version.id } }),
  ], templateChanged)
  return { id: version.id, name: version.templateName, number: version.number }
}
