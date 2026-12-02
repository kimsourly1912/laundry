import { describe, expect, it } from 'vitest'
import { SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import { svgPromptRules } from '../svg-prompt'

describe('the AI prompt\'s app values (D57)', () => {
  it('asks only for the app values the template prints', () => {
    const rules = svgPromptRules(['shop_name', 'shop_phone', 'slip_date'])
    for (const value of SVG_SYSTEM_FIELDS) {
      expect(rules.includes(value), value).toBe(['shop_name', 'shop_phone', 'slip_date'].includes(value))
    }
    expect(rules).toContain('Use no other app values.')
  })

  it('asks for none when the slip prints none, and still forbids typing shop details', () => {
    const rules = svgPromptRules([])
    for (const value of SVG_SYSTEM_FIELDS) expect(rules).not.toContain(value)
    expect(rules).toContain('Never type a shop’s name')
  })

  it('asks for a box around each value of open length it prints (D60)', () => {
    expect(svgPromptRules(['shop_address', 'slip_date'])).toContain('(each text field, shop_address) a box: data-width="W"')
    expect(svgPromptRules([])).toContain('(each text field) a box:')
  })
})
