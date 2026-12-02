import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { updateShopSchema } from '#shared/contracts/platform-shops'
import { updateShopSettingsSchema } from '#shared/contracts/shop-settings'
import { shopProfileFormSchema, toShopProfileForm, toShopProfileRequest } from '../schemas/shop-profile-form'

const t = (key: string) => key
const saved = { name: 'Sokha Laundry', phone: null, phone2: '098765432', address: 'St 271', contact: null, note: 'Kept 30 days', currency: 'KHR' as const, exchangeRate: 4100 }

describe('shopProfileFormSchema (D56)', () => {
  it('opens the saved profile (none as blank) and sends it back at the version opened', () => {
    const form = toShopProfileForm(saved)
    expect(form).toMatchObject({ phone: '', contact: '', phone2: '098765432', exchangeRate: '4100' })
    expect(v.parse(updateShopSettingsSchema, toShopProfileRequest(form, 4))).toEqual({ version: 4, ...saved })
  })

  it('a cleared optional field is stored as none', () => {
    const form = { ...toShopProfileForm(saved), phone2: '', note: '', exchangeRate: ' ' }
    expect(v.parse(updateShopSettingsSchema, toShopProfileRequest(form, 1))).toMatchObject({ phone2: null, note: null, exchangeRate: null })
  })

  it('takes the rate with a thousands separator', () => {
    expect(toShopProfileRequest({ ...toShopProfileForm(saved), exchangeRate: '4,050' }, 1).exchangeRate).toBe(4050)
  })

  it('the platform\'s Shop details send the same body', () => {
    expect(v.parse(updateShopSchema, toShopProfileRequest(toShopProfileForm(saved), 2))).toEqual({ version: 2, ...saved })
  })

  it.each([
    ['no name', { name: ' ' }],
    ['letters in the phone', { phone: '012 abc' }],
    ['spaces in the second phone', { phone2: '012 345 678' }],
    ['an address over 200 characters', { address: 'a'.repeat(201) }],
    ['a contact over 100 characters', { contact: 'a'.repeat(101) }],
    ['a note over 200 characters', { note: 'a'.repeat(201) }],
    ['a rate with decimals', { exchangeRate: '4100.5' }],
    ['a rate below 1,000', { exchangeRate: '410' }],
    ['letters in the rate', { exchangeRate: 'abc' }],
  ])('refuses %s, like the contract', (_case, change) => {
    const form = { ...toShopProfileForm(saved), ...change }
    expect(v.safeParse(shopProfileFormSchema(t), form).success).toBe(false)
    expect(v.safeParse(updateShopSettingsSchema, toShopProfileRequest(form, 1)).success).toBe(false)
  })
})
