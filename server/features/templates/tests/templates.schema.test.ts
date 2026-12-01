import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { blankDesign } from '#shared/contracts/slip-design'
import { images, templates, templateVersions } from '#server/features/templates/templates.schema'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { createOwner } from '#server/tests/support/auth'
import { createTestTemplate } from '#server/tests/support/slips'

// The templates tables' own rules, enforced by the database: the template editor and saved slips
// rely on them.

let db: Db
let a: { shopId: string, userId: string }

beforeEach(async () => {
  db = await createTestDb()
  a = await createOwner(db)
})

describe('templates and versions', () => {
  it('names are unique whatever the case', async () => {
    const design = blankDesign(800, 520)
    await db.insert(templates).values({ id: '01900000-0000-7000-8000-000000000001', name: 'Linda slip', design, createdBy: a.userId })
    await expect(db.insert(templates).values({ id: '01900000-0000-7000-8000-000000000002', name: 'LINDA SLIP', design, createdBy: a.userId })).rejects.toThrow()
  })

  it('a version number is used once per template; a template with versions can\'t be deleted', async () => {
    const { templateId } = await createTestTemplate(db, a.userId)
    await expect(db.insert(templateVersions).values({ id: '01900000-0000-7000-8000-000000000003', templateId, number: 1, design: blankDesign(800, 520), createdBy: a.userId })).rejects.toThrow()
    await db.insert(templateVersions).values({ id: '01900000-0000-7000-8000-000000000004', templateId, number: 2, design: blankDesign(800, 520), createdBy: a.userId })
    await expect(db.delete(templates).where(eq(templates.id, templateId))).rejects.toThrow()
  })
})

describe('images', () => {
  const image = { name: 'slip.png', type: 'image/png' as const, width: 800, height: 600, size: 1000, data: 'iVBORw0KGgo=' }

  it('only PNG or JPEG, up to 1 MB, 200–2000 px a side', async () => {
    let n = 10
    const insert = (values: Partial<typeof image>) => db.insert(images).values({ ...image, ...values, id: `01900000-0000-7000-8000-0000000000${++n}`, createdBy: a.userId })
    await insert({})
    await expect(insert({ type: 'image/gif' as never })).rejects.toThrow()
    await expect(insert({ size: 1024 * 1024 + 1 })).rejects.toThrow()
    await expect(insert({ width: 199 })).rejects.toThrow()
    await expect(insert({ height: 2001 })).rejects.toThrow()
  })
})
