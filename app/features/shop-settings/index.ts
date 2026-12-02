/**
 * The shop-settings feature's public API (D56): the shop's profile, which the owner keeps and every
 * slip prints, and its form, shared with the platform's Shop details; Today's first-use checklist.
 */
export { useShopSettings } from './composables/useShopSettings'
export { default as ShopProfilePage } from './components/ShopProfilePage.vue'
export { default as ShopProfileFields } from './components/ShopProfileFields.vue'
export { default as ShopSetupChecklist } from './components/ShopSetupChecklist.vue'
export type { ShopProfileForm } from './schemas/shop-profile-form'
export { emptyShopProfileForm, shopProfileFormSchema, toShopProfileForm, toShopProfileRequest } from './schemas/shop-profile-form'
