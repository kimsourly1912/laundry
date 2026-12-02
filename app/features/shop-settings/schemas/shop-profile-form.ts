import * as v from 'valibot'
import type { Currency, ShopProfile, updateShopSettingsSchema } from '#shared/contracts/shop-settings'
import { CURRENCIES, SHOP_ADDRESS_MAX, SHOP_CONTACT_MAX, SHOP_NAME_MAX, SHOP_NOTE_MAX, SHOP_PHONE_MAX } from '#shared/contracts/shop-settings'

/**
 * The shop's profile form (D56, docs/standards/forms.md): the owner's Shop profile and the
 * platform's Shop details share it. The contract's rules with messages in the user's language;
 * never looser than `shared/contracts/shop-settings.ts`.
 */

type Translate = (key: string, params?: Record<string, unknown>) => string

/** Every field as typed: blank optional text is sent as blank and stored as none. */
export interface ShopProfileForm {
  name: string
  phone: string
  phone2: string
  address: string
  contact: string
  note: string
  currency: Currency
}

const optional = (t: Translate, max: number) => v.pipe(v.string(), v.maxLength(max, t('validation.maxLength', { max })))
const phone = (t: Translate) => v.pipe(optional(t, SHOP_PHONE_MAX), v.regex(/^\d*$/, t('validation.phone')))

export function shopProfileFormSchema(t: Translate) {
  return v.object({
    name: v.pipe(v.string(), v.trim(), v.minLength(1, t('validation.required')), v.maxLength(SHOP_NAME_MAX, t('validation.maxLength', { max: SHOP_NAME_MAX }))),
    phone: phone(t),
    phone2: phone(t),
    address: optional(t, SHOP_ADDRESS_MAX),
    contact: optional(t, SHOP_CONTACT_MAX),
    note: optional(t, SHOP_NOTE_MAX),
    currency: v.picklist(CURRENCIES),
  })
}

export function emptyShopProfileForm(): ShopProfileForm {
  return { name: '', phone: '', phone2: '', address: '', contact: '', note: '', currency: 'KHR' }
}

/** The saved profile as the form opens it: none as blank. */
export function toShopProfileForm(profile: ShopProfile): ShopProfileForm {
  const { name, phone, phone2, address, contact, note, currency } = profile
  return { name, phone: phone ?? '', phone2: phone2 ?? '', address: address ?? '', contact: contact ?? '', note: note ?? '', currency }
}

/** The request body, at the version the form opened with; the server trims and stores blank as none. */
export function toShopProfileRequest(form: ShopProfileForm, version: number): v.InferInput<typeof updateShopSettingsSchema> {
  return { version, ...form }
}
