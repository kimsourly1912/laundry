import { describe, expect, it } from 'vitest'
import type { SlipData } from '#shared/contracts/slip-design'
import * as v from 'valibot'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { byteLength, createSvgTemplateSchema, SVG_SOURCE_MAX } from '#shared/contracts/svg-slip-template'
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

  it('draws the shop\'s profile placeholders (D56) from the slip\'s copy; empty or missing draws nothing', () => {
    const keys = ['shop_name', 'shop_phone', 'shop_phone_2', 'shop_address', 'shop_contact', 'shop_note']
    const parsed = inspectNativeSvg(svg(binding + keys.map((key, i) => `<text x="40" y="${100 + i * 30}" data-field="${key}"></text>`).join('')), fields)
    expect(parsed.issues).toEqual([])
    const calls: string[] = []
    const text: SlipText = { advance: () => 1, centreToBaseline: () => 0, paths: (value) => {
      calls.push(value)
      return '<path/>'
    } }
    const order = { number: null, date: null, amount: null, paid: null, phone: null }
    const shop = { name: 'City Laundry', phone: '012345678', phone2: null, address: 'St 271', contact: '@citylaundry', note: 'We keep clothes for 30 days.', logoImageId: null, currency: 'KHR' as const }
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop, values: {} }, text })
    expect(calls).toEqual(['City Laundry', '012345678', 'St 271', '@citylaundry', 'We keep clothes for 30 days.'])
    // A slip saved before the profile's newer fields keeps drawing.
    calls.length = 0
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop: { name: 'Old', phone: null, address: null, logoImageId: null, currency: 'KHR' }, values: {} }, text })
    expect(calls).toEqual(['Old'])
  })

  it('draws the total in each currency (D56): the slip\'s own, the other at its saved rate, or nothing', () => {
    const parsed = inspectNativeSvg(svg(binding + '<text x="40" y="100" data-field="total_khr"></text><text x="40" y="140" data-field="total_usd"></text>'), fields)
    expect(parsed.issues).toEqual([])
    const calls: string[] = []
    const text: SlipText = { advance: () => 1, centreToBaseline: () => 0, paths: (value) => {
      calls.push(value)
      return '<path/>'
    } }
    const order = { number: null, date: null, amount: 15000, paid: null, phone: null }
    const shop = { name: 'City Laundry', phone: null, address: null, logoImageId: null, currency: 'KHR' as const }
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop: { ...shop, exchangeRate: 4100 }, values: {} }, text })
    expect(calls).toEqual(['15,000៛', '$3.66'])
    calls.length = 0
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop, values: {} }, text })
    expect(calls).toEqual(['15,000៛'])
  })

  it('reserves the profile placeholders: a template field can\'t take their keys', () => {
    const draft = { name: 'T', svg: svg(binding), fields: [...fields, { key: 'shop_phone', label: 'Phone', type: 'text' as const, required: false }] }
    expect(v.safeParse(createSvgTemplateSchema, draft).success).toBe(false)
  })
})

describe('the SVG\'s size, in UTF-8 bytes', () => {
  // A Khmer letter is 3 bytes: Khmer text fills the limit three times faster than Latin. Lines of
  // 180 letters, as a slip's labels and notes are (a text holds at most 200).
  const khmerLines = (count: number) => Array.from({ length: count }, (_, i) => `<text x="40" y="${90 + i}">${'ក'.repeat(180)}</text>`).join('')
  const under = svg(binding + khmerLines(400)) // about 235 KB
  const over = svg(binding + khmerLines(520)) // about 300 KB, but under 120 000 characters

  it('accepts detailed artwork up to the limit, and refuses more bytes even with fewer characters', () => {
    expect(byteLength(under)).toBeLessThanOrEqual(SVG_SOURCE_MAX)
    expect(inspectNativeSvg(under, fields).issues).toEqual([])
    expect(over.length).toBeLessThan(SVG_SOURCE_MAX)
    expect(byteLength(over)).toBeGreaterThan(SVG_SOURCE_MAX)
    expect(inspectNativeSvg(over, fields).issues).toEqual([{ kind: 'size' }])
  })

  it('the save contract counts the same bytes', () => {
    const draft = (source: string) => ({ name: 'Big', fields, svg: source })
    expect(v.safeParse(createSvgTemplateSchema, draft(under)).success).toBe(true)
    expect(v.safeParse(createSvgTemplateSchema, draft(over)).issues?.[0]?.message).toBe('At most 256 KB of SVG')
  })
})
