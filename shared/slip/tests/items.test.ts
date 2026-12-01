import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { svgFieldKeySchema } from '#shared/contracts/svg-slip-template'
import { INTAKE_GROUPS, INTAKE_ITEMS, intakeFieldId } from '../items'

describe('the laundry item list', () => {
  it('gives every item one key, one field key, and a group that exists', () => {
    const keys = INTAKE_ITEMS.map(item => item.key)
    expect(new Set(keys).size).toBe(keys.length)
    const ids = INTAKE_ITEMS.map(intakeFieldId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of INTAKE_ITEMS) {
      expect(INTAKE_GROUPS).toContain(item.group)
      expect(v.is(svgFieldKeySchema, intakeFieldId(item))).toBe(true)
    }
  })

  it('names a count `<key>_count` and everything else by its key', () => {
    const find = (key: string) => INTAKE_ITEMS.find(item => item.key === key)!
    expect(intakeFieldId(find('shirt'))).toBe('shirt_count')
    expect(intakeFieldId(find('bedding_kg'))).toBe('bedding_kg')
    expect(intakeFieldId(find('express'))).toBe('express')
  })
})
