import { describe, expect, it } from 'vitest'
import type { SlipData } from '#shared/contracts/slip-design'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { drawNativeSvg, inspectNativeSvg } from '../native-svg'
import type { SlipText } from '../text'

const fields: SvgSlipField[] = [{ key: 'shirts', label: 'Shirts', type: 'whole_number', required: true }]
const svg = (source: string) => '<svg viewBox="0 0 800 560">' + source + '</svg>'
const binding = '<text x="40" y="50" data-field="shirts"></text>'

describe('the pasted SVG contract', () => {
  it.each([
    ['<script>something</script>', 'tag'],
    ['<rect x="2" onload="test()"/>', 'attribute'],
    ['<rect fill="url(https://example.test/image.svg)"/>', 'value'],
    ['<image href="https://example.test/image.svg"/>', 'tag'],
    ['<foreignObject/>', 'tag'],
    ['<text x="1" y="2" data-field="other"/>', 'unknown'],
    [binding + binding, 'duplicate'],
    ['<rect x="1" y="2" width="10" height="10"/>', 'missing'],
    ['<g><rect x="1" y="2" width="10" height="10"></g>', 'format'],
  ])('rejects %s', (markup, issue) => {
    expect(inspectNativeSvg(svg(markup), fields).issues[0]?.kind).toBe(issue)
  })

  it('renders a zero only when it is entered, and passes plain text to the trusted font renderer', () => {
    const parsed = inspectNativeSvg(svg(binding), fields)
    expect(parsed.issues).toEqual([])
    expect(parsed.drawing).toMatchObject({ width: 800, height: 560 })
    const calls: string[] = []
    const text: SlipText = {
      advance: () => 1,
      centreToBaseline: () => 0,
      paths: (value) => {
        calls.push(value)
        return '<path/>'
      },
    }
    const data: SlipData = {
      order: { number: null, date: null, amount: null, paid: null, phone: null },
      shop: { name: 'City Laundry', phone: null, address: null, logoImageId: null, currency: 'KHR' },
      values: {},
    }
    drawNativeSvg({ drawing: parsed.drawing!, fields, data, text })
    expect(calls).toEqual([])
    const output = drawNativeSvg({ drawing: parsed.drawing!, fields, data: { ...data, values: { shirts: 0 } }, text })
    expect(calls).toEqual(['0'])
    expect(output).toContain('<path/>')
    expect(output).not.toContain('data-field')
  })
})
