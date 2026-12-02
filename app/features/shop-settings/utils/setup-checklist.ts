/**
 * Today's first-use checklist (D56): add the shop's phone, set a price for every item the active
 * slip can price. Each row needs its statement; a row the user can't act on is never shown.
 */

export type SetupStep
  = | { id: 'phone', done: boolean }
    | { id: 'prices', done: boolean, set: number, needed: number }

interface SetupChecklistOptions {
  /** The shop profile's phone; `null` when it has none. */
  phone: string | null
  /** The active slip's priced items (`amount: null`: no price yet); empty without an active slip. */
  items: readonly { amount: number | null }[]
  /** `shop:update`: the user can add the phone. */
  canEditProfile: boolean
  /** `price:write`: the user can set prices. */
  canSetPrices: boolean
}

/** The checklist's rows, or none once every row the user can act on is done. */
export function setupChecklist(options: SetupChecklistOptions): SetupStep[] {
  const { phone, items, canEditProfile, canSetPrices } = options
  const steps: SetupStep[] = []
  if (canEditProfile) steps.push({ id: 'phone', done: Boolean(phone) })
  // Without an active slip there is nothing to price yet.
  if (canSetPrices && items.length) {
    const set = items.filter(item => item.amount !== null).length
    steps.push({ id: 'prices', done: set === items.length, set, needed: items.length })
  }
  return steps.some(step => !step.done) ? steps : []
}
