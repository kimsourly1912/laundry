import { describe, expect, it } from 'vitest'
import { setupChecklist } from '../utils/setup-checklist'

const owner = { canEditProfile: true, canSetPrices: true }
const priced = [{ amount: 1500 }, { amount: 2000 }, { amount: null }]

describe('setupChecklist (D56)', () => {
  it('shows the phone first, then prices n of m, while either is missing', () => {
    expect(setupChecklist({ ...owner, phone: null, items: priced })).toEqual([
      { id: 'phone', done: false },
      { id: 'prices', done: false, set: 2, needed: 3 },
    ])
  })

  it('ticks a done row and keeps the list while another is missing', () => {
    expect(setupChecklist({ ...owner, phone: '012345678', items: priced })).toEqual([
      { id: 'phone', done: true },
      { id: 'prices', done: false, set: 2, needed: 3 },
    ])
    expect(setupChecklist({ ...owner, phone: null, items: [{ amount: 0 }] })).toEqual([
      { id: 'phone', done: false },
      { id: 'prices', done: true, set: 1, needed: 1 },
    ])
  })

  it('hides once both are done', () => {
    expect(setupChecklist({ ...owner, phone: '012345678', items: [{ amount: 1500 }, { amount: 0 }] })).toEqual([])
  })

  it('without an active slip, asks for the phone only, and hides once it is there', () => {
    expect(setupChecklist({ ...owner, phone: null, items: [] })).toEqual([{ id: 'phone', done: false }])
    expect(setupChecklist({ ...owner, phone: '012345678', items: [] })).toEqual([])
  })

  it('shows only the rows the user may act on; staff sees nothing', () => {
    expect(setupChecklist({ phone: null, items: priced, canEditProfile: false, canSetPrices: true })).toEqual([{ id: 'prices', done: false, set: 2, needed: 3 }])
    expect(setupChecklist({ phone: null, items: priced, canEditProfile: true, canSetPrices: false })).toEqual([{ id: 'phone', done: false }])
    expect(setupChecklist({ phone: null, items: priced, canEditProfile: false, canSetPrices: false })).toEqual([])
  })
})
