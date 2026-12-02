import type { CreateOrderInput, OrderTemplate, TotalSource } from '#shared/contracts/orders'
import type { Currency } from '#shared/contracts/shop-settings'
import type { SlipDesign } from '#shared/contracts/slip-design'
import type { SlipFill } from '#shared/slip/values'
import { checkFill, cleanValues } from '#shared/slip/values'

/**
 * The New slip form's pure rules (plan §3): what the server is sent, and what is kept when the
 * shop's slip changes under the owner. Tested in `tests/order-form.test.ts`.
 */

/** What the owner filled, carried onto another version: only the values it has fields for, and that still fit. */
export function carryFill(fill: SlipFill, design: SlipDesign): SlipFill {
  const has = (type: string) => design.elements.some(element => element.type === type)
  const carried = {
    values: cleanValues(design, fill.values),
    phone: has('phone') ? fill.phone : '',
    amount: has('amount') ? fill.amount : null,
    paid: false,
  }
  const problems = checkFill(design, carried)
  carried.values = Object.fromEntries(Object.entries(carried.values).filter(([key]) => problems[key]?.code !== 'invalid'))
  return carried
}

/**
 * The body of `POST /api/shop/orders`: the version filled, never a number, date or shop.
 * `totalSource` says whether the total is the one the prices make or typed, `currency` the slip's (D56).
 */
export function toCreateRequest(options: { fill: SlipFill, template: Pick<OrderTemplate, 'versionId' | 'design'>, totalSource: TotalSource, currency?: Currency }): CreateOrderInput {
  const { fill, template, totalSource, currency } = options
  return {
    templateVersionId: template.versionId,
    values: cleanValues(template.design, fill.values),
    phone: fill.phone.trim(),
    amount: fill.amount,
    totalSource,
    ...(currency && { currency }),
  }
}

/** The server's field errors (`values.<key>`, `phone`, `amount`) by the form's keys, with the server's text. */
export function serverProblems(fieldErrors: Record<string, string[]> | undefined): Record<string, string> {
  const problems: Record<string, string> = {}
  for (const [path, messages] of Object.entries(fieldErrors ?? {})) {
    const key = path.startsWith('values.') ? path.slice('values.'.length) : path
    if (messages[0]) problems[key] = messages[0]
  }
  return problems
}

const PHNOM_PENH_OFFSET_MS = 7 * 60 * 60 * 1000

/** The shop's day at `now` (`2026-11-18`, Phnom Penh, UTC+7 all year): the Date box in the preview. The server sets the saved one. */
export function shopToday(now = new Date()): string {
  return new Date(now.getTime() + PHNOM_PENH_OFFSET_MS).toISOString().slice(0, 10)
}
