import type { ExchangeRate, UpdateExchangeRateInput } from '#shared/contracts/exchange-rate'
import type { Db } from '#server/utils/batch'
import { requireOneChange, runBatch } from '#server/utils/batch'
import { versionConflict } from '#server/utils/errors'
import { auditStatement } from '#server/features/platform'
import type { PlatformActor } from '#server/features/identity'
import * as repo from './exchange-rate.repository'

/**
 * The exchange rate (D59): one for every shop, set by the platform. Prices and slips are in dollars;
 * the rate only works out a total's riel figure. A slip keeps the rate it was saved with.
 */

/** The platform's rate; none set before the first save. */
export async function getExchangeRate(db: Db): Promise<ExchangeRate> {
  return (await repo.findRate(db)) ?? { rate: null, version: 1 }
}

/** Whole riel per dollar for a shop's counter and new slips; `null`: none set. */
export async function currentRate(db: Db): Promise<number | null> {
  return (await getExchangeRate(db)).rate
}

/**
 * The platform sets the rate at the version it read (409 `VERSION_CONFLICT` when stale), audited as
 * a platform action with the old and new rate. Saved slips keep theirs.
 */
export async function updateExchangeRate(db: Db, actor: PlatformActor, input: UpdateExchangeRateInput, now = new Date()): Promise<ExchangeRate> {
  const { rate, version } = input
  const before = await getExchangeRate(db)
  await runBatch(db, [
    repo.updateRateAtVersion(db, { rate, version, now }),
    requireOneChange(db),
    auditStatement(db, { userId: actor.userId, shopId: null, requestId: actor.requestId }, { action: 'exchange_rate.update', targetType: 'exchange_rate', targetId: 'platform', data: { from: before.rate, to: rate } }, now),
  ], () => versionConflict('The exchange rate'))
  return getExchangeRate(db)
}
