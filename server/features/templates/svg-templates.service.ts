import type { InferOutput } from 'valibot'
import { toPage } from '#shared/contracts/common'
import type { PageQuery } from '#shared/contracts/common'
import type { ActiveSvgTemplate, ShopSlipStatus, SvgTemplateDetail, SvgTemplateDraft, SvgTemplateVersionDetail, SvgTemplateVersionItem, activateSvgTemplateSchema, moveShopsSchema } from '#shared/contracts/svg-slip-template'
import { inspectNativeSvg } from '#shared/slip/native-svg'
import { svgAppValuesOf, svgTemplateDesign, svgTemplateFields } from '#shared/slip/svg-template-design'
import type { SlipDesign } from '#shared/contracts/slip-design'
import type { PlatformActor } from '#server/features/identity'
import { auditStatement } from '#server/features/platform'
import type { Db } from '#server/utils/batch'
import { isUniqueViolation, requireOneChange, runBatch } from '#server/utils/batch'
import { apiError, notFound } from '#server/utils/errors'
import { newId } from '#server/utils/ids'
import { activateSvgStatement, activationsOfShops, findActiveSvg, requireActiveSvg, shopExists, shopsOnVersions } from './svg-activations.repository'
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

/** What Publish freezes: the SVG, the fields and the app values (the paper size follows from the SVG). */
function publishedPart(design: SlipDesign) {
  return JSON.stringify({ svg: design.svgSource, fields: svgTemplateFields(design), appValues: svgAppValuesOf(design) })
}

function publishState(draft: SlipDesign, latest: repo.VersionRow | undefined) {
  return {
    published: latest ? { id: latest.id, number: latest.number } : null,
    unpublishedChanges: !latest || publishedPart(draft) !== publishedPart(latest.design),
  }
}

export async function listSvgTemplates(db: Db, query: PageQuery & { publishedOnly?: boolean }) {
  const { rows, total } = await repo.listSvgTemplateRows(db, query)
  const items = await Promise.all(rows.map(async ({ id, name, design }) => ({ id, name, ...publishState(design, await repo.findLatestVersion(db, id)) })))
  return toPage(items, query, total)
}

export async function getSvgTemplate(db: Db, id: string): Promise<SvgTemplateDetail> {
  const row = await loadSvgTemplate(db, id)
  return {
    id: row.id,
    name: row.name,
    svg: row.svg,
    fields: svgTemplateFields(row.design),
    appValues: svgAppValuesOf(row.design),
    version: row.version,
    ...publishState(row.design, await repo.findLatestVersion(db, id)),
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
  const appValues = svgAppValuesOf(row.design)
  const { drawing, issues } = inspectNativeSvg({ source: row.svg, fields, appValues })
  if (!drawing || issues.length || !fields.length) {
    throw apiError(422, 'SLIP_SVG_INVALID', 'Check the SVG and field bindings before publishing.')
  }
  const design = svgTemplateDesign({ name: row.name, svg: row.svg, fields, appValues }, drawing)
  const latest = await repo.findLatestVersion(db, id)
  if (latest && publishedPart(latest.design) === publishedPart(design)) throw nothingToPublish(latest.number)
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

/** A shop's version with its template's latest: the same unless a newer one was published. */
async function withLatest(db: Db, row: { id: string, templateId: string, name: string, number: number }): Promise<ActiveSvgTemplate> {
  const latest = await repo.findLatestVersion(db, row.templateId)
  return { id: row.id, templateId: row.templateId, name: row.name, number: row.number, latest: latest ? { id: latest.id, number: latest.number } : { id: row.id, number: row.number } }
}

export async function getShopActiveSvg(db: Db, shopId: string): Promise<ActiveSvgTemplate | null> {
  if (!await shopExists(db, shopId)) throw notFound('This shop')
  const row = await findActiveSvg(db, shopId)
  return row ? withLatest(db, row) : null
}

/** The slip template of each listed shop (the Shops list, D52). A shop without one is left out. */
export async function shopSlipStatuses(db: Db, shopIds: readonly string[]): Promise<ShopSlipStatus[]> {
  const rows = await activationsOfShops(db, shopIds)
  return Promise.all(rows.map(async row => ({ shopId: row.shopId, ...await withLatest(db, row) })))
}

/** A template's published versions, newest first, each with the shops that use it (D52). */
export async function listSvgVersions(db: Db, templateId: string): Promise<SvgTemplateVersionItem[]> {
  await loadSvgTemplate(db, templateId)
  const versions = await repo.listVersionRows(db, templateId)
  const shops = await shopsOnVersions(db, versions.map(version => version.id))
  return versions.map(version => ({
    id: version.id,
    number: version.number,
    publishedAt: version.createdAt.toISOString(),
    shops: shops.filter(shop => shop.versionId === version.id).map(({ id, name }) => ({ id, name })),
  }))
}

async function loadVersion(db: Db, options: { templateId: string, versionId: string }) {
  const { templateId, versionId } = options
  await loadSvgTemplate(db, templateId)
  const [version] = await repo.findVersions(db, [versionId])
  if (!version || version.templateId !== templateId || version.design.svgSource === undefined) throw notFound('This version')
  return { ...version, svg: version.design.svgSource }
}

/** What one version froze, read-only (View, Copy to editor). */
export async function getSvgVersion(db: Db, options: { templateId: string, versionId: string }): Promise<SvgTemplateVersionDetail> {
  const version = await loadVersion(db, options)
  return {
    id: version.id,
    number: version.number,
    templateId: version.templateId,
    publishedAt: version.createdAt.toISOString(),
    fields: svgTemplateFields(version.design),
    appValues: svgAppValuesOf(version.design),
    svg: version.svg,
  }
}

/**
 * Moves shops to one version of the template in one batch (D52): each shop must still be on the
 * version the request read (409 `VERSION_CONFLICT` otherwise, and no shop moves). Also a rollback:
 * any published version of the template may be the target.
 */
export async function moveShopsToVersion(db: Db, actor: PlatformActor, options: { templateId: string, versionId: string, input: InferOutput<typeof moveShopsSchema> }) {
  const { templateId, versionId, input } = options
  const version = await loadVersion(db, { templateId, versionId })
  const now = new Date()
  await runBatch(db, input.shops.flatMap(({ shopId, activeVersionId }) => [
    requireActiveSvg(db, { shopId, versionId: activeVersionId }),
    activateSvgStatement(db, { shopId, versionId: version.id }),
    recordAudit(db, { actor, id: templateId, shopId, action: 'slip-template.activate', now, data: { versionId: version.id } }),
  ]), templateChanged)
  return listSvgVersions(db, templateId)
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
  return withLatest(db, { id: version.id, templateId: version.templateId, name: version.templateName, number: version.number })
}
