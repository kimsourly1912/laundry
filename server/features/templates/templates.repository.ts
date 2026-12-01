import { and, count, desc, eq, gt, inArray, max, ne, sql } from 'drizzle-orm'
import type { PageQuery } from '#shared/contracts/common'
import type { TemplateListQuery, TemplateStatus } from '#shared/contracts/templates'
import type { SlipDesign } from '#shared/contracts/slip-design'
import type { Db, Statement } from '#server/utils/batch'
import { readInChunks, requireCount } from '#server/utils/batch'
import { containsText, firstRow } from '#server/utils/query'
import { templates, templateVersions } from './templates.schema'

/**
 * Templates and their versions (data-model → templates). Platform tables: no `shop_id`, and only the
 * platform's routes reach these functions. A shop reaches a template through `template_shops`
 * (`attachments.repository.ts`) or its own order.
 */

// --- Reads ---

const templateColumns = {
  id: templates.id,
  name: templates.name,
  status: templates.status,
  design: templates.design,
  version: templates.version,
  createdAt: templates.createdAt,
  updatedAt: templates.updatedAt,
}

export interface TemplateRow {
  id: string
  name: string
  status: TemplateStatus
  design: SlipDesign
  version: number
  createdAt: Date
  updatedAt: Date
}

export function findTemplate(db: Db, templateId: string): Promise<TemplateRow | undefined> {
  return firstRow(db.select(templateColumns).from(templates).where(eq(templates.id, templateId)))
}

/**
 * The platform's templates, a page at a time, most recently changed first (`templates_status_updated_idx`
 * for a status). Without a status, archived ones are left out: they're asked for by name.
 */
export async function listTemplates(db: Db, query: TemplateListQuery): Promise<{ rows: TemplateRow[], total: number }> {
  const { status, search, page, pageSize } = query
  const where = and(
    status ? eq(templates.status, status) : ne(templates.status, 'archived'),
    sql`json_type(${templates.design}, '$.svgSource') is null`,
    search ? containsText(templates.name, search) : undefined,
  )
  const [rows, [counted]] = await db.batch([
    db.select(templateColumns).from(templates).where(where).orderBy(desc(templates.updatedAt), desc(templates.id)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: count() }).from(templates).where(where),
  ])
  return { rows, total: counted?.total ?? 0 }
}

export async function listSvgTemplateRows(db: Db, query: PageQuery & { publishedOnly?: boolean }): Promise<{ rows: { id: string, name: string, design: SlipDesign }[], total: number }> {
  const where = and(
    sql`json_type(${templates.design}, '$.svgSource') = 'text'`,
    query.publishedOnly ? eq(templates.status, 'published') : ne(templates.status, 'archived'),
  )
  const [rows, [counted]] = await db.batch([
    db.select({ id: templates.id, name: templates.name, design: templates.design }).from(templates).where(where)
      .orderBy(desc(templates.updatedAt), desc(templates.id)).limit(query.pageSize).offset((query.page - 1) * query.pageSize),
    db.select({ total: count() }).from(templates).where(where),
  ])
  return { rows, total: counted?.total ?? 0 }
}

export interface VersionRow {
  id: string
  templateId: string
  number: number
  design: SlipDesign
  createdAt: Date
}

const versionColumns = {
  id: templateVersions.id,
  templateId: templateVersions.templateId,
  number: templateVersions.number,
  design: templateVersions.design,
  createdAt: templateVersions.createdAt,
}

/**
 * Each template's latest version number: the highest `number` (`template_versions_template_number_unique`).
 * Templates with no version yet are missing from the map.
 */
export async function latestNumbers(db: Db, templateIds: readonly string[]): Promise<Map<string, number>> {
  const rows = await readInChunks(templateIds, ids => db.select({ templateId: templateVersions.templateId, number: max(templateVersions.number) })
    .from(templateVersions).where(inArray(templateVersions.templateId, ids)).groupBy(templateVersions.templateId))
  return new Map(rows.flatMap(row => (row.number === null ? [] : [[row.templateId, row.number] as const])))
}

/** The template's latest published version, or `undefined` before its first Publish. */
export function findLatestVersion(db: Db, templateId: string): Promise<VersionRow | undefined> {
  return firstRow(db.select(versionColumns).from(templateVersions).where(eq(templateVersions.templateId, templateId)).orderBy(desc(templateVersions.number)))
}

/** A template's versions, newest first, without their designs (the Versions tab, D52). */
export function listVersionRows(db: Db, templateId: string): Promise<{ id: string, number: number, createdAt: Date }[]> {
  return db.select({ id: templateVersions.id, number: templateVersions.number, createdAt: templateVersions.createdAt })
    .from(templateVersions).where(eq(templateVersions.templateId, templateId)).orderBy(desc(templateVersions.number))
}

export interface VersionWithTemplateRow extends VersionRow {
  templateName: string
}

/** Versions by id with their template's name (an order's version: never a later one). */
export function findVersions(db: Db, versionIds: readonly string[]): Promise<VersionWithTemplateRow[]> {
  return readInChunks(versionIds, ids => db.select({ ...versionColumns, templateName: templates.name })
    .from(templateVersions).innerJoin(templates, eq(templates.id, templateVersions.templateId)).where(inArray(templateVersions.id, ids)))
}

/** Aborts the batch when the template has a version after `number`: it was published again meanwhile. */
export function requireNoVersionAfter(db: Db, templateId: string, number: number): Statement {
  return requireCount(db, db.$count(templateVersions, and(eq(templateVersions.templateId, templateId), gt(templateVersions.number, number))), 0)
}

// --- Write statements ---

interface NewTemplate {
  id: string
  name: string
  design: SlipDesign
  userId: string
  now: Date
}

export function insertTemplateStatement(db: Db, template: NewTemplate): Statement {
  const { id, name, design, userId, now } = template
  return db.insert(templates).values({ id, name, design, status: 'draft', version: 1, createdBy: userId, createdAt: now, updatedAt: now })
}

interface TemplateChange {
  id: string
  version: number
  now: Date
  set: { name?: string, design?: SlipDesign, status?: TemplateStatus }
}

/**
 * Changes the template only while it's still at `version` and not archived, and moves it to the
 * next version. Follow it with `requireOneChange`.
 */
export function updateTemplateAtVersion(db: Db, change: TemplateChange): Statement {
  const { id, version, now, set } = change
  return db.update(templates)
    .set({ ...set, version: sql`${templates.version} + 1`, updatedAt: now })
    .where(and(eq(templates.id, id), eq(templates.version, version), ne(templates.status, 'archived')))
}

/** Brings an archived template back to `status`, only while it's still at `version` and archived. Follow it with `requireOneChange`. */
export function restoreTemplateAtVersion(db: Db, change: { id: string, version: number, now: Date, status: 'draft' | 'published' }): Statement {
  const { id, version, now, status } = change
  return db.update(templates)
    .set({ status, version: sql`${templates.version} + 1`, updatedAt: now })
    .where(and(eq(templates.id, id), eq(templates.version, version), eq(templates.status, 'archived')))
}

interface NewVersion {
  id: string
  templateId: string
  number: number
  design: SlipDesign
  userId: string
  now: Date
}

/** A published version: never changed afterwards. Its number is unique per template, so two publishes never share one. */
export function insertVersionStatement(db: Db, version: NewVersion): Statement {
  const { id, templateId, number, design, userId, now } = version
  return db.insert(templateVersions).values({ id, templateId, number, design, createdBy: userId, createdAt: now })
}
