import { apiError, notFound } from '#server/utils/errors'
import type { FillProblems } from '#shared/slip/values'
import { fillProblemText } from '#shared/slip/values'

export const OrderErrorCodes = {
  SLIP_VALUES_INVALID: 'SLIP_VALUES_INVALID',
  SLIP_ALREADY_VOID: 'SLIP_ALREADY_VOID',
  PRICES_CHANGED: 'PRICES_CHANGED',
} as const

/** 409 (D56): the calculated total the form sent no longer matches the shop's prices. */
export function pricesChanged() {
  return apiError(409, OrderErrorCodes.PRICES_CHANGED, 'Prices changed since this slip was opened. Check the new total and save again.')
}

export function orderNotFound() {
  return notFound('This slip')
}

export function slipAlreadyVoid() {
  return apiError(409, OrderErrorCodes.SLIP_ALREADY_VOID, 'This slip has already been voided.')
}

/**
 * 422: a value doesn't fit the order's template version (plan §6.8). `fieldErrors` names each by its
 * path in the request: `values.<key>`, `phone`, `amount`.
 */
export function slipValuesInvalid(problems: FillProblems) {
  const fieldErrors: Record<string, string[]> = {}
  for (const [key, problem] of Object.entries(problems)) {
    const path = key === 'phone' || key === 'amount' ? key : `values.${key}`
    fieldErrors[path] = [fillProblemText(problem)]
  }
  return apiError(422, OrderErrorCodes.SLIP_VALUES_INVALID, 'Some boxes of the slip need a look.', { fieldErrors })
}
