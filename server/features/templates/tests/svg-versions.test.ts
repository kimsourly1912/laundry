import { beforeEach, expect, it } from 'vitest'
import type { SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { activateSvgTemplate, createSvgTemplate, getShopActiveSvg, getSvgVersion, listSvgVersions, moveShopsToVersion, publishSvgTemplate, shopSlipStatuses, updateSvgTemplate } from '#server/features/templates'
import type { PlatformActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'

// Versions and the shops on them (D52), with two shops: moving one shop never moves the other, and
// each shop's status is its own.

let db: Db
let admin: PlatformActor
let shopA: string
let shopB: string

beforeEach(async () => {
  db = await createTestDb()
  const a = await createOwner(db, { name: 'Alpha Wash' })
  const b = await createOwner(db, { name: 'Beta Wash' })
  shopA = a.shopId
  shopB = b.shopId
  admin = { userId: a.userId, platformRole: 'superadmin' }
})

const svg = '<svg viewBox="0 0 800 560"><text x="40" y="80" data-field="shirt"></text></svg>'
const fields = [{ key: 'shirt', label: 'Shirt', required: true, type: 'whole_number' as const }]

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string } }) => `${error.statusCode} ${error.data?.code}`)
}

async function publishNext(saved: SvgTemplateDetail, x: number) {
  const { name, fields, appValues, version } = saved
  const updated = await updateSvgTemplate(db, admin, { id: saved.id, input: { name, fields, appValues, version, svg: svg.replace('x="40"', `x="${x}"`) } })
  return publishSvgTemplate(db, admin, { id: updated.id, version: updated.version })
}

/** Template with v1 and v2; both shops on v1. */
async function setUp() {
  const draft = await createSvgTemplate(db, admin, { name: 'City Wash', svg, fields, appValues: [] })
  const first = await publishSvgTemplate(db, admin, { id: draft.id, version: draft.version })
  const v1 = first.published!.id
  await activateSvgTemplate(db, admin, { shopId: shopA, input: { versionId: v1, activeVersionId: null } })
  await activateSvgTemplate(db, admin, { shopId: shopB, input: { versionId: v1, activeVersionId: null } })
  const second = await publishNext(first, 45)
  return { id: draft.id, v1, v2: second.published!.id }
}

it('lists versions newest first with the shops on each, and shows each version read-only', async () => {
  const { id, v1, v2 } = await setUp()
  const versions = await listSvgVersions(db, id)
  expect(versions.map(version => ({ number: version.number, shops: version.shops.map(shop => shop.name) }))).toEqual([
    { number: 2, shops: [] },
    { number: 1, shops: ['Alpha Wash', 'Beta Wash'] },
  ])
  expect(await getSvgVersion(db, { templateId: id, versionId: v1 })).toMatchObject({ number: 1, fields, svg })
  expect((await getSvgVersion(db, { templateId: id, versionId: v2 })).svg).toContain('x="45"')

  // A version of another template answers 404, as a missing one.
  const other = await createSvgTemplate(db, admin, { name: 'Other', svg, fields, appValues: [] })
  expect(await refusal(getSvgVersion(db, { templateId: other.id, versionId: v1 }))).toBe('404 NOT_FOUND')
})

it('says which shops have a newer version, each for its own shop', async () => {
  const { v1, v2 } = await setUp()
  expect(await getShopActiveSvg(db, shopA)).toMatchObject({ id: v1, number: 1, latest: { id: v2, number: 2 } })
  const statuses = await shopSlipStatuses(db, [shopA])
  expect(statuses).toHaveLength(1)
  expect(statuses[0]).toMatchObject({ shopId: shopA, number: 1, latest: { number: 2 } })
})

it('moves only the shops asked for, and rolls back to an earlier version', async () => {
  const { id, v1, v2 } = await setUp()
  await moveShopsToVersion(db, admin, { templateId: id, versionId: v2, input: { shops: [{ shopId: shopA, activeVersionId: v1 }] } })
  expect((await getShopActiveSvg(db, shopA))?.id).toBe(v2)
  expect((await getShopActiveSvg(db, shopB))?.id).toBe(v1)

  const rolledBack = await moveShopsToVersion(db, admin, { templateId: id, versionId: v1, input: { shops: [{ shopId: shopA, activeVersionId: v2 }] } })
  expect(rolledBack.map(version => version.shops.length)).toEqual([0, 2])
})

it('moves no shop when one was changed meanwhile', async () => {
  const { id, v1, v2 } = await setUp()
  await moveShopsToVersion(db, admin, { templateId: id, versionId: v2, input: { shops: [{ shopId: shopB, activeVersionId: v1 }] } })
  // Shop B was read on v1 but is on v2 now: the whole move stops.
  const stale = moveShopsToVersion(db, admin, { templateId: id, versionId: v2, input: { shops: [{ shopId: shopA, activeVersionId: v1 }, { shopId: shopB, activeVersionId: v1 }] } })
  expect(await refusal(stale)).toBe('409 VERSION_CONFLICT')
  expect((await getShopActiveSvg(db, shopA))?.id).toBe(v1)
})
