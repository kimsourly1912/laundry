import * as v from 'valibot'
import type { updateExchangeRateSchema } from '#shared/contracts/exchange-rate'
import { EXCHANGE_RATE_MAX, EXCHANGE_RATE_MIN } from '#shared/contracts/exchange-rate'

/**
 * The platform's exchange rate form (D59, docs/standards/forms.md): whole riel per dollar, typed
 * with or without a thousands separator. The contract's rule with a message in the user's language;
 * never looser than `shared/contracts/exchange-rate.ts`.
 */

type Translate = (key: string, params?: Record<string, unknown>) => string

export interface ExchangeRateForm {
  /** Whole riel per dollar, as typed (`4,100`); blank: no rate. */
  rate: string
}

/** `4,100` → 4100; `null` for blank or anything that isn't whole riel. */
function parseRate(text: string): number | null {
  const plain = text.replace(/[,\s]/g, '')
  return /^\d+$/.test(plain) ? Number(plain) : null
}

export function exchangeRateFormSchema(t: Translate) {
  return v.object({
    rate: v.pipe(v.string(), v.check((text) => {
      if (!text.trim()) return true
      const rate = parseRate(text)
      return rate !== null && rate >= EXCHANGE_RATE_MIN && rate <= EXCHANGE_RATE_MAX
    }, t('exchangeRate.invalid', { min: EXCHANGE_RATE_MIN, max: EXCHANGE_RATE_MAX }))),
  })
}

/** The saved rate as the form opens it: none as blank. */
export function toExchangeRateForm(rate: number | null): ExchangeRateForm {
  return { rate: rate === null ? '' : String(rate) }
}

/** The request body, at the version the form opened with. */
export function toExchangeRateRequest(form: ExchangeRateForm, version: number): v.InferInput<typeof updateExchangeRateSchema> {
  return { version, rate: form.rate.trim() ? parseRate(form.rate) ?? Number.NaN : null }
}
