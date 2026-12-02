import * as v from 'valibot'
import type { PriceList, SavePricesInput } from '#shared/contracts/prices'
import { PRICE_MAX } from '#shared/contracts/prices'
import { moneyInput, parseMoney } from '~/utils/format'

/**
 * The Prices form (D56, docs/standards/forms.md): one dollar amount as typed per item key (D59);
 * blank is no price. Saved whole: only the rows that changed are sent, each at the version it
 * opened with.
 */

type Translate = (key: string, params?: Record<string, unknown>) => string

/** Typed text by item key. */
export type PricesForm = Record<string, string>

export function pricesFormSchema(t: Translate) {
  const amount = v.pipe(v.string(), v.check(text => !text.trim() || isAmount(text), t('prices.invalid')))
  return v.record(v.string(), amount)
}

function isAmount(text: string): boolean {
  const cents = parseMoney(text, 'USD')
  return cents !== null && cents <= PRICE_MAX
}

/**
 * A price as it is typed: digits and one point with at most two decimals. With `done` (the field
 * is left), it reads `1.50`, and a lone `.` or `0.` is tidied.
 */
export function priceText(text: string, done = false): string {
  const [whole = '', ...rest] = text.replace(/[^\d.]/g, '').split('.')
  const fraction = rest.join('').slice(0, 2)
  const integer = whole.replace(/^0+(?=\d)/, '')
  if (!done) return rest.length ? `${integer}.${fraction}` : integer
  return integer || fraction ? `${integer || '0'}.${fraction.padEnd(2, '0')}` : ''
}

/** The saved list as the form opens it: no price as blank. */
export function toPricesForm(list: PriceList): PricesForm {
  return Object.fromEntries(list.items.map(item => [item.key, item.amount === null ? '' : moneyInput(item.amount, 'USD')]))
}

/** The changed rows only, each at the version read; `null` when nothing changed. */
export function toSavePricesRequest(form: PricesForm, list: PriceList): SavePricesInput | null {
  const items = list.items.flatMap((item) => {
    const text = form[item.key]?.trim() ?? ''
    const amount = text ? parseMoney(text, 'USD') : null
    return amount === item.amount ? [] : [{ key: item.key, amount, version: item.version }]
  })
  return items.length ? { items } : null
}
