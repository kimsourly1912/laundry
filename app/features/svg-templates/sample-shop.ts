import type { SlipShop } from '#shared/contracts/slip-design'
import { SHOP_ADDRESS_MAX, SHOP_CONTACT_MAX, SHOP_NAME_MAX, SHOP_NOTE_MAX } from '#shared/contracts/shop-settings'

type Translate = (key: string) => string

/** `text` repeated, a space between, to `length` characters (less a trailing space): the longest a value can be (D60). */
export function longestText(text: string, length: number): string {
  return Array.from({ length: Math.ceil(length / (text.length + 1)) }, () => text).join(' ').slice(0, length).trimEnd()
}

/** The made-up rate a preview's riel total is drawn at (D59): the platform's own is set apart. */
export const SAMPLE_RATE = 4100

/**
 * The made-up shop a template's preview is drawn for: every profile placeholder (D56) has a value,
 * and the slip is in dollars at `SAMPLE_RATE` (D59), so `total_khr` and `total_usd` both print.
 * `longest` fills each value of open length to its limit, to see how the design holds it (D60).
 */
export function sampleShop(t: Translate, options: { name?: string, longest?: boolean } = {}): SlipShop {
  const { name, longest } = options
  const long = (length: number) => longestText(t('svgTemplates.longSampleText'), length)
  return {
    name: longest ? long(SHOP_NAME_MAX) : name || t('svgTemplates.sampleShop'),
    phone: '012345678',
    phone2: '098765432',
    address: longest ? long(SHOP_ADDRESS_MAX) : t('svgTemplates.sampleAddress'),
    contact: longest ? long(SHOP_CONTACT_MAX) : t('svgTemplates.sampleContact'),
    note: longest ? long(SHOP_NOTE_MAX) : t('svgTemplates.sampleFooter'),
    logoImageId: null,
    currency: 'USD',
    exchangeRate: SAMPLE_RATE,
  }
}
