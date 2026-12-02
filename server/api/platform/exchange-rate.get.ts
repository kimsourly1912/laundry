import { getExchangeRate } from '#server/features/exchange-rate'

/** `GET /api/platform/exchange-rate`: the rate every shop uses (D59). */
export default defineEventHandler(async (event) => {
  await requirePlatformPermission(event, { rate: ['read'] })
  return getExchangeRate(useDb())
})
