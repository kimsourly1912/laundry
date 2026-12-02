import type { PriceList } from '#shared/contracts/prices'

/** The shop's prices for its active slip (`GET /api/shop/prices`, D56): Prices edits them, New slip adds them up. */
export function usePriceList() {
  return useApiQuery('prices:list', () => apiFetch<PriceList>('/shop/prices'))
}
