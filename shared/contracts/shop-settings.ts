import * as v from 'valibot'
import { nameSchema, optionalTextSchema, versionSchema } from './common'

/**
 * The shop's profile (D56): what its slips print through the profile placeholders. The owner keeps
 * it (`PATCH /api/shop/settings`); the platform can fill it during setup
 * (`PATCH /api/platform/shops/:shopId`). Each saved slip keeps a copy (D33).
 */

export const CURRENCIES = ['KHR', 'USD'] as const
export type Currency = typeof CURRENCIES[number]

export const SHOP_NAME_MAX = 80
export const SHOP_PHONE_MAX = 30
export const SHOP_ADDRESS_MAX = 200
export const SHOP_CONTACT_MAX = 100
export const SHOP_NOTE_MAX = 200
/** Whole riel per dollar (D56): a counter's posted rate is around 4,000. */
export const EXCHANGE_RATE_MIN = 1000
export const EXCHANGE_RATE_MAX = 10000

/** A phone number as shown to customers: digits only. */
const shopPhoneSchema = v.pipe(optionalTextSchema(SHOP_PHONE_MAX), v.check(phone => phone === null || /^\d+$/.test(phone), 'Digits only'))

/** Every profile field, all sent on each save. Blank optional text is stored as none. */
export const shopProfileEntries = {
  name: nameSchema(SHOP_NAME_MAX, 'Shop name'),
  phone: shopPhoneSchema,
  phone2: shopPhoneSchema,
  address: optionalTextSchema(SHOP_ADDRESS_MAX),
  /** A Telegram or Facebook line, as the shop writes it. */
  contact: optionalTextSchema(SHOP_CONTACT_MAX),
  /** The slip's footer, e.g. "Not responsible after 30 days". */
  note: optionalTextSchema(SHOP_NOTE_MAX),
  /** Slips keep a copy of it (D33), so it may change at any time. */
  currency: v.picklist(CURRENCIES),
  /**
   * The shop's own rate, whole riel per dollar; `null`: none. With one, a slip in the other currency
   * is calculated too, and a slip can print its total in both (D56).
   */
  exchangeRate: v.nullable(v.pipe(v.number(), v.integer('Whole riel'), v.minValue(EXCHANGE_RATE_MIN, `From ${EXCHANGE_RATE_MIN}`), v.maxValue(EXCHANGE_RATE_MAX, `Up to ${EXCHANGE_RATE_MAX}`))),
}

/** `PATCH /api/shop/settings`: the owner's profile, all of it, at the version read. */
export const updateShopSettingsSchema = v.strictObject({ version: versionSchema, ...shopProfileEntries })
export type UpdateShopSettingsInput = v.InferOutput<typeof updateShopSettingsSchema>

/** The profile without its version: the fields a save sets. */
export type ShopProfile = Omit<UpdateShopSettingsInput, 'version'>
export const SHOP_PROFILE_FIELDS = Object.keys(shopProfileEntries) as (keyof ShopProfile)[]

/** The shop's profile as the owner's app reads it (`GET /api/shop/settings`). */
export interface ShopSettings extends ShopProfile {
  version: number
}
