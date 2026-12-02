import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { updateExchangeRateSchema } from '#shared/contracts/exchange-rate'
import { exchangeRateFormSchema, toExchangeRateForm, toExchangeRateRequest } from '../schemas/exchange-rate-form'

const t = (key: string) => key

describe('exchangeRateFormSchema (D59)', () => {
  it('opens the saved rate and sends it back at the version opened', () => {
    expect(toExchangeRateForm(4100)).toEqual({ rate: '4100' })
    expect(v.parse(updateExchangeRateSchema, toExchangeRateRequest(toExchangeRateForm(4100), 3))).toEqual({ version: 3, rate: 4100 })
  })

  it('takes the rate with a thousands separator', () => {
    expect(toExchangeRateRequest({ rate: '4,050' }, 1).rate).toBe(4050)
  })

  it('a cleared rate is sent as none', () => {
    expect(toExchangeRateForm(null)).toEqual({ rate: '' })
    expect(v.parse(updateExchangeRateSchema, toExchangeRateRequest({ rate: ' ' }, 1))).toEqual({ version: 1, rate: null })
  })

  it.each([
    ['decimals', '4100.5'],
    ['a rate below 1,000', '410'],
    ['a rate above 10,000', '10001'],
    ['letters', 'abc'],
  ])('refuses %s, like the contract', (_case, rate) => {
    expect(v.safeParse(exchangeRateFormSchema(t), { rate }).success).toBe(false)
    expect(v.safeParse(updateExchangeRateSchema, toExchangeRateRequest({ rate }, 1)).success).toBe(false)
  })
})
