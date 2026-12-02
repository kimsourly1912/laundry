import { beforeEach, expect, it } from 'vitest'
import { safeParse } from 'valibot'
import { createSvgTemplateSchema } from '#shared/contracts/svg-slip-template'
import type { SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { createSvgTemplate, getSvgTemplate, listSvgTemplates, publishSvgTemplate, updateSvgTemplate } from '#server/features/templates'
import type { PlatformActor } from '#server/features/identity'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'
import { counterDesign, createTestTemplate } from '#server/tests/support/slips'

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

function edit(saved: SvgTemplateDetail, change: Partial<Pick<SvgTemplateDetail, 'name' | 'svg' | 'fields' | 'appValues'>>) {
  const { name, svg, fields, appValues, version } = saved
  return updateSvgTemplate(db, admin, { id: saved.id, input: { name, svg, fields, appValues, version, ...change } })
}

async function listed(id: string) {
  return (await listSvgTemplates(db, { page: 1, pageSize: 20 })).items.find(item => item.id === id)
}

it('says whether the saved draft differs from the latest published version', async () => {
  const draft = await createSvgTemplate(db, admin, { name: 'City Wash', svg, fields, appValues: [] })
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
  expect(safeParse(createSvgTemplateSchema, { name: 'A', svg: '', fields: [{ ...checkbox, required: true }], appValues: [] }).success).toBe(false)
  expect(safeParse(createSvgTemplateSchema, { name: 'A', svg: '', fields: [{ ...checkbox, required: false }], appValues: [] }).success).toBe(true)
})

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string } }) => `${error.statusCode} ${error.data?.code}`)
}

it('publishes only an SVG that binds each chosen app value and no other (D57)', async () => {
  const named = svg.replace('</svg>', '<text x="40" y="20" data-field="shop_name"></text></svg>')
  // Ticked but not in the SVG.
  const missing = await createSvgTemplate(db, admin, { name: 'Missing', svg, fields, appValues: ['shop_name'] })
  expect(await refusal(publishSvgTemplate(db, admin, { id: missing.id, version: missing.version }))).toBe('422 SLIP_SVG_INVALID')
  // In the SVG but not ticked.
  const unchosen = await createSvgTemplate(db, admin, { name: 'Unchosen', svg: named, fields, appValues: [] })
  expect(await refusal(publishSvgTemplate(db, admin, { id: unchosen.id, version: unchosen.version }))).toBe('422 SLIP_SVG_INVALID')

  const draft = await edit(unchosen, { appValues: ['shop_name'] })
  const first = await publishSvgTemplate(db, admin, { id: draft.id, version: draft.version })
  expect(first).toMatchObject({ appValues: ['shop_name'], published: { number: 1 }, unpublishedChanges: false })
  // The choice is part of a version: unticking is a change to publish.
  const unticked = await edit(first, { appValues: [] })
  expect(unticked.unpublishedChanges).toBe(true)
})

it('reads a template saved before D57 from its SVG\'s app bindings, with nothing new to publish', async () => {
  const { appValues: _, ...legacy } = counterDesign()
  const { templateId } = await createTestTemplate(db, admin.userId, { design: legacy })
  const saved = await getSvgTemplate(db, templateId)
  expect(saved).toMatchObject({ appValues: ['shop_name', 'slip_number', 'slip_date'], unpublishedChanges: false })
  expect(await refusal(publishSvgTemplate(db, admin, { id: templateId, version: saved.version }))).toBe('409 INVALID_STATE')
})
