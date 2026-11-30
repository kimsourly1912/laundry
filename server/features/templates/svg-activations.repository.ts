import { and, eq } from 'drizzle-orm'
import type { Db } from '#server/utils/batch'
import { requireCount } from '#server/utils/batch'
import { firstRow } from '#server/utils/query'
import { slipTemplateActivations, templates, templateVersions } from './templates.schema'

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
