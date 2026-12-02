import * as v from 'valibot'
import type { PriceList, SavePricesInput } from '#shared/contracts/prices'
import type { Currency } from '#shared/contracts/shop-settings'
import { AMOUNT_MAX } from '#shared/slip/values'
import { moneyInput, parseMoney } from '~/utils/format'

/**
 * The Prices form (D56, docs/standards/forms.md): one amount as typed per item key; blank is no
 * price. Saved whole: only the rows that changed are sent, each at the version it opened with.
 */

type Translate = (key: string, params?: Record<string, unknown>) => string

/** Typed text by item key. */
export type PricesForm = Record<string, string>

export function pricesFormSchema(t: Translate, currency: Currency) {
  const amount = v.pipe(v.string(), v.check(text => !text.trim() || isAmount(text, currency), t(currency === 'KHR' ? 'prices.invalidKhr' : 'prices.invalidUsd')))
  return v.record(v.string(), amount)
}

function isAmount(text: string, currency: Currency): boolean {
  const minor = parseMoney(text, currency)
  return minor !== null && minor <= AMOUNT_MAX
}

/** The saved list as the form opens it: no price as blank. */
export function toPricesForm(list: PriceList): PricesForm {
  return Object.fromEntries(list.items.map(item => [item.key, item.amount === null ? '' : moneyInput(item.amount, list.currency)]))
}

/** The changed rows only, each at the version read; `null` when nothing changed. */
export function toSavePricesRequest(form: PricesForm, list: PriceList): SavePricesInput | null {
  const items = list.items.flatMap((item) => {
    const text = form[item.key]?.trim() ?? ''
    const amount = text ? parseMoney(text, list.currency) : null
    return amount === item.amount ? [] : [{ key: item.key, amount, version: item.version }]
  })
  return items.length ? { items } : null
}
