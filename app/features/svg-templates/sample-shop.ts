import type { SlipShop } from '#shared/contracts/slip-design'
import type { Currency } from '#shared/contracts/shop-settings'

type Translate = (key: string) => string

/** The made-up shop a template's preview is drawn for: every profile placeholder (D56) has a value. */
export function sampleShop(t: Translate, options: { name?: string, currency: Currency }): SlipShop {
  const { name, currency } = options
  return {
    name: name || t('svgTemplates.sampleShop'),
    phone: '012345678',
    phone2: '098765432',
    address: t('svgTemplates.sampleAddress'),
    contact: t('svgTemplates.sampleContact'),
    note: t('svgTemplates.sampleFooter'),
    logoImageId: null,
    currency,
  }
}
