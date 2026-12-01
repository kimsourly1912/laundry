import type { OrderTemplate } from '#shared/contracts/orders'

/** The shop's activated slip template (`GET /api/shop/slip-template`), which New slip fills (D52). */
export function useSlipTemplate() {
  return useApiQuery('orders:template', () => apiFetch<{ active: OrderTemplate | null }>('/shop/slip-template'))
}
