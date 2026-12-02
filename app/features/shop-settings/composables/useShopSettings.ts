import type { ShopSettings } from '#shared/contracts/shop-settings'

/** The shop's profile (`GET /api/shop/settings`): what New slip draws on the slip and Shop profile edits (D56). */
export function useShopSettings() {
  return useApiQuery('shop-settings:settings', () => apiFetch<ShopSettings>('/shop/settings'))
}
