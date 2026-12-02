import { updateExchangeRateSchema } from '#shared/contracts/exchange-rate'
import { updateExchangeRate } from '#server/features/exchange-rate'

/** `PUT /api/platform/exchange-rate`: the platform sets the rate at the version it read (D59). */
export default defineEventHandler(async (event) => {
  const actor = await requirePlatformPermission(event, { rate: ['update'] })
  const input = await readValidBody(event, updateExchangeRateSchema)
  return updateExchangeRate(useDb(), actor, input)
})
