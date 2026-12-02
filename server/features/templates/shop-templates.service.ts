import type { OrderTemplate } from '#shared/contracts/orders'
import type { SlipDesign } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import type { Db, Statement } from '#server/utils/batch'
import type { ShopActor } from '#server/features/identity'
import { findActiveSvg, requireActiveSvg } from './svg-activations.repository'
import * as repo from './templates.repository'
import type { VersionWithTemplateRow } from './templates.repository'
import { templateChangedForOrder } from './templates.errors'

/**
 * The slip template as a shop sees it (plan §2, D52): the one published version the platform
 * activated for it. The shop always comes from the caller's actor, never from the request.
 */

/** The shop's activated version, which New slip fills; `null` before the platform activates one. */
export async function shopSlipTemplate(db: Db, actor: ShopActor): Promise<OrderTemplate | null> {
  const active = await findActiveSvg(db, actor.shopId)
  if (!active) return null
  return { templateId: active.templateId, name: active.name, versionId: active.id, versionNumber: active.number, design: active.design }
}

/**
 * The fields of the shop's activated version (D56: what its prices are for); `null` before the
 * platform activates one. The shop comes from the caller: the actor's, or the platform's path.
 */
export async function activeSlipFields(db: Db, shopId: string): Promise<SvgSlipField[] | null> {
  const active = await findActiveSvg(db, shopId)
  return active ? svgTemplateFields(active.design) : null
}

export interface OrderableVersion {
  versionId: string
  templateId: string
  number: number
  templateName: string
  design: SlipDesign
}

/**
 * The version a new slip is filled on: it must be the shop's activated version (409
 * `TEMPLATE_CHANGED` otherwise, so the owner reloads the form). `orderableVersionGuards` checks it
 * again inside the slip's batch, the one place that can't race with a change of activation.
 */
export async function orderableVersion(db: Db, shopId: string, versionId: string): Promise<OrderableVersion> {
  const active = await findActiveSvg(db, shopId)
  if (!active || active.id !== versionId) throw templateChangedForOrder()
  return { versionId: active.id, templateId: active.templateId, number: active.number, templateName: active.name, design: active.design }
}

/** The slip's batch stops (the caller turns it into `templateChangedForOrder`) if the activation changed. */
export function orderableVersionGuards(db: Db, shopId: string, version: OrderableVersion): Statement[] {
  return [requireActiveSvg(db, { shopId, versionId: version.versionId })]
}

/** Versions by id, with their template's name: what a saved slip is drawn on. */
export async function versionsById(db: Db, versionIds: readonly string[]): Promise<Map<string, VersionWithTemplateRow>> {
  const rows = await repo.findVersions(db, [...new Set(versionIds)])
  return new Map(rows.map(row => [row.id, row]))
}
