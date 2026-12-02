import * as v from 'valibot'
import type { Currency, ShopProfile, updateShopSettingsSchema } from '#shared/contracts/shop-settings'
import { CURRENCIES, EXCHANGE_RATE_MAX, EXCHANGE_RATE_MIN, SHOP_ADDRESS_MAX, SHOP_CONTACT_MAX, SHOP_NAME_MAX, SHOP_NOTE_MAX, SHOP_PHONE_MAX } from '#shared/contracts/shop-settings'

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
  /** Whole riel per dollar, as typed (`4,100`); blank: no rate. */
  exchangeRate: string
}

/** `4,100` → 4100; `null` for blank or anything that isn't whole riel. */
function parseRate(text: string): number | null {
  const plain = text.replace(/[,\s]/g, '')
  return /^\d+$/.test(plain) ? Number(plain) : null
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
    exchangeRate: v.pipe(v.string(), v.check((text) => {
      if (!text.trim()) return true
      const rate = parseRate(text)
      return rate !== null && rate >= EXCHANGE_RATE_MIN && rate <= EXCHANGE_RATE_MAX
    }, t('shopProfile.rateInvalid', { min: EXCHANGE_RATE_MIN, max: EXCHANGE_RATE_MAX }))),
  })
}

export function emptyShopProfileForm(): ShopProfileForm {
  return { name: '', phone: '', phone2: '', address: '', contact: '', note: '', currency: 'KHR', exchangeRate: '' }
}

/** The saved profile as the form opens it: none as blank. */
export function toShopProfileForm(profile: ShopProfile): ShopProfileForm {
  const { name, phone, phone2, address, contact, note, currency, exchangeRate } = profile
  return { name, phone: phone ?? '', phone2: phone2 ?? '', address: address ?? '', contact: contact ?? '', note: note ?? '', currency, exchangeRate: exchangeRate === null ? '' : String(exchangeRate) }
}

/** The request body, at the version the form opened with; the server trims and stores blank as none. */
export function toShopProfileRequest(form: ShopProfileForm, version: number): v.InferInput<typeof updateShopSettingsSchema> {
  const { exchangeRate, ...text } = form
  return { version, ...text, exchangeRate: exchangeRate.trim() ? parseRate(exchangeRate) ?? Number.NaN : null }
}
