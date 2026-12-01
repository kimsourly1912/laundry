import { beforeEach, expect, it } from 'vitest'
import { safeParse } from 'valibot'
import { createSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import type { SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { createSvgTemplate, getSvgTemplate, listSvgTemplates, publishSvgTemplate, updateSvgTemplate } from '#server/features/templates'
import type { PlatformActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'

// Platform tables only (no shop_id): the editor's publish state (D51).

let db: Db
let admin: PlatformActor

beforeEach(async () => {
  db = await createTestDb()
  const { userId } = await createOwner(db, { name: 'Alpha Wash' })
  admin = { userId, platformRole: 'superadmin' }
})

const svg = '<svg viewBox="0 0 800 560"><text x="40" y="80" data-field="shirt"></text></svg>'
const fields = [{ key: 'shirt', label: 'Shirt', required: true, type: 'whole_number' as const }]

function edit(saved: SvgTemplateDetail, change: Partial<Pick<SvgTemplateDetail, 'name' | 'svg' | 'fields'>>) {
  const { name, svg, fields, version } = saved
  return updateSvgTemplate(db, admin, { id: saved.id, input: { name, svg, fields, version, ...change } })
}

async function listed(id: string) {
  return (await listSvgTemplates(db, { page: 1, pageSize: 20 })).items.find(item => item.id === id)
}

it('says whether the saved draft differs from the latest published version', async () => {
  const draft = await createSvgTemplate(db, admin, { name: 'City Wash', svg, fields })
  expect(draft).toMatchObject({ published: null, unpublishedChanges: true })
  expect(await listed(draft.id)).toMatchObject({ published: null, unpublishedChanges: true })

  const first = await publishSvgTemplate(db, admin, { id: draft.id, version: draft.version })
  expect(first).toMatchObject({ published: { number: 1 }, unpublishedChanges: false })
  expect(await listed(draft.id)).toMatchObject({ unpublishedChanges: false })

  // The name isn't part of a version: renaming leaves nothing to publish.
  const renamed = await edit(first, { name: 'City Wash 2026' })
  expect(renamed.unpublishedChanges).toBe(false)

  const moved = await edit(renamed, { svg: svg.replace('x="40"', 'x="45"') })
  expect(moved.unpublishedChanges).toBe(true)
  expect(await listed(draft.id)).toMatchObject({ published: { number: 1 }, unpublishedChanges: true })

  const optional = await edit(moved, { svg, fields: [{ ...fields[0]!, required: false }] })
  expect(optional.unpublishedChanges).toBe(true)

  const reverted = await edit(optional, { fields })
  expect(reverted.unpublishedChanges).toBe(false)
  expect(await getSvgTemplate(db, draft.id)).toMatchObject({ unpublishedChanges: false })
})

it('refuses a required checkbox', () => {
  const checkbox = { key: 'wash', label: 'Wash', type: 'checkbox' as const }
  expect(safeParse(createSvgTemplateSchema, { name: 'A', svg: '', fields: [{ ...checkbox, required: true }] }).success).toBe(false)
  expect(safeParse(createSvgTemplateSchema, { name: 'A', svg: '', fields: [{ ...checkbox, required: false }] }).success).toBe(true)
})
