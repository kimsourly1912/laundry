import { and, asc, eq, inArray } from 'drizzle-orm'
import { organization } from '#server/db/tables'
import type { Db } from '#server/utils/batch'
import { readInChunks, requireCount } from '#server/utils/batch'
import { firstRow } from '#server/utils/query'
import { slipTemplateActivations, templates, templateVersions } from './templates.schema'

/**
 * Which version each shop uses (data-model → slip_template_activations): shop-owned rows the
 * platform sets. These reads give the platform its own setting back (a shop's name and version),
 * never the shop's slips (D52).
 */

export function findActiveSvg(db: Db, shopId: string) {
  return firstRow(db.select({
    id: templateVersions.id,
    templateId: templates.id,
    name: templates.name,
    number: templateVersions.number,
    design: templateVersions.design,
  }).from(slipTemplateActivations)
    .innerJoin(templateVersions, eq(templateVersions.id, slipTemplateActivations.versionId))
    .innerJoin(templates, eq(templates.id, templateVersions.templateId))
    .where(eq(slipTemplateActivations.shopId, shopId)))
}

export function requireActiveSvg(db: Db, options: { shopId: string, versionId: string | null }) {
  const { shopId, versionId } = options
  return requireCount(db, db.$count(slipTemplateActivations, and(
    eq(slipTemplateActivations.shopId, shopId),
    versionId ? eq(slipTemplateActivations.versionId, versionId) : undefined,
  )), versionId ? 1 : 0)
}

export function activateSvgStatement(db: Db, options: { shopId: string, versionId: string }) {
  return db.insert(slipTemplateActivations).values(options).onConflictDoUpdate({
    target: slipTemplateActivations.shopId,
    set: { versionId: options.versionId },
  })
}

/** The shops on each of these versions, by shop name. */
export function shopsOnVersions(db: Db, versionIds: readonly string[]) {
  return readInChunks(versionIds, ids => db.select({ versionId: slipTemplateActivations.versionId, id: organization.id, name: organization.name })
    .from(slipTemplateActivations)
    .innerJoin(organization, eq(organization.id, slipTemplateActivations.shopId))
    .where(inArray(slipTemplateActivations.versionId, ids))
    .orderBy(asc(organization.name)))
}

/** The active version of each of these shops; a shop without one is missing. */
export function activationsOfShops(db: Db, shopIds: readonly string[]) {
  return readInChunks(shopIds, ids => db.select({
    shopId: slipTemplateActivations.shopId,
    id: templateVersions.id,
    templateId: templates.id,
    name: templates.name,
    number: templateVersions.number,
  }).from(slipTemplateActivations)
    .innerJoin(templateVersions, eq(templateVersions.id, slipTemplateActivations.versionId))
    .innerJoin(templates, eq(templates.id, templateVersions.templateId))
    .where(inArray(slipTemplateActivations.shopId, ids)))
}

export async function shopExists(db: Db, shopId: string): Promise<boolean> {
  return (await db.$count(organization, eq(organization.id, shopId))) > 0
}
