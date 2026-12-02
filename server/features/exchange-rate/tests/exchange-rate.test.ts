import { and, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { authorizePlatform } from '#server/features/identity'
import type { PlatformActor } from '#server/features/identity'
import { currentRate, getExchangeRate, updateExchangeRate } from '#server/features/exchange-rate'
import { auditEvents } from '#server/features/platform/platform.schema'
import type { Db } from '#server/utils/batch'
import { createTestDb } from '#server/tests/support/db'
import { createTestUser } from '#server/tests/support/auth'

// The platform's exchange rate (D59): one for every shop, set by the platform, at the version read.

let db: Db
let actor: PlatformActor
beforeEach(async () => {
  db = await createTestDb()
  const admin = await createTestUser(db, { role: 'superadmin' })
  actor = { userId: admin.userId, platformRole: 'superadmin', requestId: 'req-1' }
})

function refusal(promise: Promise<unknown>) {
  return promise.then(() => 'allowed', (error: { statusCode?: number, data?: { code?: string }, message?: string }) =>
    error.statusCode ? `${error.statusCode} ${error.data?.code}` : `error: ${error.message}`)
}

const rateAudit = () => db.select().from(auditEvents).where(and(eq(auditEvents.action, 'exchange_rate.update'), eq(auditEvents.targetId, 'platform')))

describe('the exchange rate', () => {
  it('starts with none set (migration 0015)', async () => {
    expect(await getExchangeRate(db)).toEqual({ rate: null, version: 1 })
    expect(await currentRate(db)).toBeNull()
  })

  it('the platform sets and clears it at the version read; each change is a platform audit row', async () => {
    expect(await updateExchangeRate(db, actor, { version: 1, rate: 4100 })).toEqual({ rate: 4100, version: 2 })
    expect(await currentRate(db)).toBe(4100)
    expect(await updateExchangeRate(db, actor, { version: 2, rate: null })).toEqual({ rate: null, version: 3 })
    expect((await rateAudit()).map(row => [row.shopId, row.actorUserId, row.data])).toEqual([
      [null, actor.userId, { from: null, to: 4100 }],
      [null, actor.userId, { from: 4100, to: null }],
    ])
  })

  it('409 VERSION_CONFLICT on a stale version: the rate stays and nothing is audited', async () => {
    await updateExchangeRate(db, actor, { version: 1, rate: 4100 })
    expect(await refusal(updateExchangeRate(db, actor, { version: 1, rate: 4000 }))).toBe('409 VERSION_CONFLICT')
    expect(await getExchangeRate(db)).toEqual({ rate: 4100, version: 2 })
    expect(await rateAudit()).toHaveLength(1)
  })

  it('two changes of one version at once: one wins, the other 409', async () => {
    const results = await Promise.all([refusal(updateExchangeRate(db, actor, { version: 1, rate: 4000 })), refusal(updateExchangeRate(db, actor, { version: 1, rate: 4200 }))])
    expect(results.sort()).toEqual(['409 VERSION_CONFLICT', 'allowed'])
    expect(await rateAudit()).toHaveLength(1)
  })

  it('only the super admin holds rate:read and rate:update; an owner or other user is 403', async () => {
    const check = (user: { id: string, role: string }, rate: ('read' | 'update')[]) => refusal(Promise.resolve().then(() => authorizePlatform({ user, permissions: { rate } })))
    expect(await check({ id: actor.userId, role: 'superadmin' }, ['read', 'update'])).toBe('allowed')
    const someone = await createTestUser(db)
    expect(await check({ id: someone.userId, role: 'user' }, ['read'])).toBe('403 FORBIDDEN')
  })
})
