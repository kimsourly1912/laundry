import * as v from 'valibot'
import { nameSchema, optionalParam, pageQuerySchema, versionSchema } from './common'
import { passwordSchema, usernameSchema } from './identity'
import { SHOP_NAME_MAX, shopProfileEntries } from './shop-settings'
import type { ShopProfile } from './shop-settings'

export { SHOP_NAME_MAX }

/**
 * The platform's shops (`/api/platform/shops`, spec §9, step M1.5): a super admin creates a shop
 * with its owner, can fill its profile during setup (D56: the owner keeps it), suspends and resumes
 * it, and helps its owner (temporary password, sign out everywhere). A super admin sees a shop's
 * profile and status, never its orders, customers or prices.
 */

export const SHOP_STATUSES = ['active', 'suspended'] as const
export type ShopStatus = typeof SHOP_STATUSES[number]

export const OWNER_NAME_MAX = 100
export const SLUG_MIN = 3
export const SLUG_MAX = 40

/** The shop's short name: lowercase letters, digits and single dashes (`sokha-laundry`). Fixed once created. */
export const slugSchema = v.pipe(
  v.string(),
  v.trim(),
  v.toLowerCase(),
  v.minLength(SLUG_MIN, `At least ${SLUG_MIN} characters`),
  v.maxLength(SLUG_MAX, `At most ${SLUG_MAX} characters`),
  v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes'),
)

/** `POST /api/platform/shops`: the shop and its owner, created together or not at all. */
export const createShopSchema = v.strictObject({
  name: nameSchema(SHOP_NAME_MAX, 'Shop name'),
  slug: slugSchema,
  owner: v.strictObject({
    name: nameSchema(OWNER_NAME_MAX, 'Owner name'),
    username: usernameSchema,
    /** Temporary: the owner must change it at the first sign-in. */
    password: passwordSchema,
  }),
})
export type CreateShopInput = v.InferOutput<typeof createShopSchema>

/** `PATCH /api/platform/shops/:shopId`: the shop's profile, all of it, at the version read (D56). */
export const updateShopSchema = v.strictObject({ version: versionSchema, ...shopProfileEntries })
export type UpdateShopInput = v.InferOutput<typeof updateShopSchema>

/** `POST …/suspend` and `…/resume`: the version the admin saw. */
export const shopStatusChangeSchema = v.strictObject({ version: versionSchema })
export type ShopStatusChangeInput = v.InferOutput<typeof shopStatusChangeSchema>

/** `POST …/owner/reset-password`: a new temporary password; every owner session ends. */
export const resetOwnerPasswordSchema = v.strictObject({ password: passwordSchema })
export type ResetOwnerPasswordInput = v.InferOutput<typeof resetOwnerPasswordSchema>

/** `GET /api/platform/shops?status=&search=&page=&pageSize=`: search is the name or short name. */
export const shopListQuerySchema = v.object({
  ...pageQuerySchema,
  status: optionalParam(v.picklist(SHOP_STATUSES)),
  search: optionalParam(v.pipe(v.string(), v.trim(), v.maxLength(100))),
})
export type ShopListQuery = v.InferOutput<typeof shopListQuerySchema>

/** The shop's owner, as the platform sees them: no password, no sessions. */
export interface ShopOwner {
  id: string
  name: string
  username: string
  /** Still on a temporary password: hasn't signed in and changed it since the last reset. */
  mustChangePassword: boolean
}

/** A shop in the platform's list and detail: its profile (printed on its slips), status and owner. */
export interface PlatformShop extends ShopProfile {
  id: string
  slug: string
  status: ShopStatus
  /** ISO 8601. */
  createdAt: string
  /** Send it back with every change (409 when someone changed the shop meanwhile). */
  version: number
  /** `null` only if the shop lost its owner (never by our routes). */
  owner: ShopOwner | null
}

/** One shop (`GET /api/platform/shops/:shopId` and every change to it). Step 2 adds its templates. */
export type PlatformShopDetail = PlatformShop
