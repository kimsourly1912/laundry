import { describe, expect, it } from 'vitest'
import type { SlipData } from '#shared/contracts/slip-design'
import * as v from 'valibot'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { byteLength, createSvgTemplateSchema, SVG_SOURCE_MAX } from '#shared/contracts/svg-slip-template'
import { drawNativeSvg, inspectNativeSvg, shortenedBindings, unboxedBindings } from '../native-svg'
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
    expect(inspectNativeSvg({ source: svg(markup), fields }).issues[0]?.kind).toBe(issue)
  })

  it('renders a zero only when it is entered, and passes plain text to the trusted font renderer', () => {
    const parsed = inspectNativeSvg({ source: svg(binding), fields })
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
      order: { code: null, date: null, amount: null, paid: null, phone: null },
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
    const parsed = inspectNativeSvg({ source: svg(binding + keys.map((key, i) => `<text x="40" y="${100 + i * 30}" data-field="${key}"></text>`).join('')), fields })
    expect(parsed.issues).toEqual([])
    const calls: string[] = []
    const text: SlipText = { advance: () => 1, centreToBaseline: () => 0, paths: (value) => {
      calls.push(value)
      return '<path/>'
    } }
    const order = { code: null, date: null, amount: null, paid: null, phone: null }
    const shop = { name: 'City Laundry', phone: '012345678', phone2: null, address: 'St 271', contact: '@citylaundry', note: 'We keep clothes for 30 days.', logoImageId: null, currency: 'KHR' as const }
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop, values: {} }, text })
    expect(calls).toEqual(['City Laundry', '012345678', 'St 271', '@citylaundry', 'We keep clothes for 30 days.'])
    // A slip saved before the profile's newer fields keeps drawing.
    calls.length = 0
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop: { name: 'Old', phone: null, address: null, logoImageId: null, currency: 'KHR' }, values: {} }, text })
    expect(calls).toEqual(['Old'])
  })

  it('draws the total in each currency (D56): the slip\'s own, the other at its saved rate, or nothing', () => {
    const parsed = inspectNativeSvg({ source: svg(binding + '<text x="40" y="100" data-field="total_khr"></text><text x="40" y="140" data-field="total_usd"></text>'), fields })
    expect(parsed.issues).toEqual([])
    const calls: string[] = []
    const text: SlipText = { advance: () => 1, centreToBaseline: () => 0, paths: (value) => {
      calls.push(value)
      return '<path/>'
    } }
    const order = { code: null, date: null, amount: 15000, paid: null, phone: null }
    const shop = { name: 'City Laundry', phone: null, address: null, logoImageId: null, currency: 'KHR' as const }
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop: { ...shop, exchangeRate: 4100 }, values: {} }, text })
    expect(calls).toEqual(['15,000៛', '$3.66'])
    calls.length = 0
    drawNativeSvg({ drawing: parsed.drawing!, fields, data: { order, shop, values: {} }, text })
    expect(calls).toEqual(['15,000៛'])
  })

  it('checks the SVG against the template\'s chosen app values (D57): each ticked one bound, no unticked one', () => {
    const bound = svg(binding + '<text x="40" y="100" data-field="shop_name"></text><text x="40" y="140" data-field="slip_date"></text>')
    expect(inspectNativeSvg({ source: bound, fields, appValues: ['shop_name', 'slip_date'] }).issues).toEqual([])
    const parsed = inspectNativeSvg({ source: bound, fields, appValues: ['shop_name', 'shop_phone'] })
    expect(parsed.issues).toEqual([{ kind: 'appMissing', key: 'shop_phone' }, { kind: 'unchosen', key: 'slip_date' }])
    // Not fatal: the preview still draws while the admin fixes it.
    expect(parsed.drawing).toBeDefined()
    // Drawing a saved version passes no choice: any app binding draws.
    expect(inspectNativeSvg({ source: bound, fields }).issues).toEqual([])
  })

  it('saves app values only once each, and a total in ៛ or $ only with a Total field (D57)', () => {
    const draft = { name: 'Slip', svg: '', fields }
    expect(v.safeParse(createSvgTemplateSchema, { ...draft, appValues: ['shop_name', 'slip_number'] }).success).toBe(true)
    expect(v.safeParse(createSvgTemplateSchema, { ...draft, appValues: ['shop_name', 'shop_name'] }).success).toBe(false)
    expect(v.safeParse(createSvgTemplateSchema, { ...draft, appValues: ['other'] }).success).toBe(false)
    const noTotal = v.safeParse(createSvgTemplateSchema, { ...draft, appValues: ['total_khr'] })
    expect(noTotal.success).toBe(false)
    expect(noTotal.issues?.map(issue => v.getDotPath(issue))).toEqual(['appValues'])
    const total: SvgSlipField = { key: 'total', label: 'Total', type: 'money', required: false }
    expect(v.safeParse(createSvgTemplateSchema, { ...draft, fields: [...fields, total], appValues: ['total_khr', 'total_usd'] }).success).toBe(true)
  })

  it('reserves the profile placeholders: a template field can\'t take their keys', () => {
    const draft = { name: 'T', svg: svg(binding), fields: [...fields, { key: 'shop_phone', label: 'Phone', type: 'text' as const, required: false }] }
    expect(v.safeParse(createSvgTemplateSchema, draft).success).toBe(false)
  })
})

describe('a text\'s box (D60)', () => {
  const order = { code: null, date: null, amount: null, paid: null, phone: null }
  const shop = (address: string) => ({ name: 'City Laundry', phone: null, address, logoImageId: null, currency: 'KHR' as const })
  /** Half the font size a character; records each line's position and size. */
  function recorder() {
    const calls: { line: string, x: number, y: number, size: number }[] = []
    const text: SlipText = {
      advance: (line, style) => [...line].length * style.size / 2,
      centreToBaseline: () => 0,
      paths: (line, style, x, y) => {
        calls.push({ line, x, y, size: style.size })
        return '<path/>'
      },
    }
    return { calls, text }
  }
  const address = (attrs: string) => svg(binding + `<text x="200" y="100" font-size="20" data-field="shop_address" ${attrs}></text>`)

  it.each([
    ['data-width="0"', 'data-width'],
    ['data-width="2001"', 'data-width'],
    ['data-width="100" data-lines="0"', 'data-lines'],
    ['data-width="100" data-lines="11"', 'data-lines'],
    ['data-width="100" data-lines="1.5"', 'data-lines'],
    ['data-lines="2"', 'data-lines'],
  ])('rejects %s', (attrs, key) => {
    expect(inspectNativeSvg({ source: address(attrs), fields }).issues).toEqual([{ kind: 'value', key }])
  })

  it('wraps a long value into the box, each line anchored on its own and a line height lower', () => {
    const { drawing } = inspectNativeSvg({ source: address('data-width="120" data-lines="2" text-anchor="end"'), fields })
    const { calls, text } = recorder()
    const data = { order, shop: shop('Chak Angre Phnom Penh'), values: {} }
    drawNativeSvg({ drawing: drawing!, fields, data, text })
    expect(calls).toEqual([
      { line: 'Chak Angre', x: 100, y: 100, size: 20 },
      { line: 'Phnom Penh', x: 100, y: 125, size: 20 },
    ])
    expect(shortenedBindings({ drawing: drawing!, fields, data, text })).toEqual([])
  })

  it('names a value cut to fit, and draws one without a box whole', () => {
    const long = 'Chak Angre Leu, Mean Chey, Phnom Penh, Cambodia'
    const boxed = inspectNativeSvg({ source: address('data-width="100"'), fields }).drawing!
    const { calls, text } = recorder()
    const data = { order, shop: shop(long), values: {} }
    expect(shortenedBindings({ drawing: boxed, fields, data, text })).toEqual(['shop_address'])
    const open = inspectNativeSvg({ source: address(''), fields }).drawing!
    expect(shortenedBindings({ drawing: open, fields, data, text })).toEqual([])
    drawNativeSvg({ drawing: open, fields, data, text })
    expect(calls).toEqual([{ line: long, x: 200, y: 100, size: 20 }])
  })

  it('warns about values of open length drawn without a box, and only those', () => {
    const note: SvgSlipField = { key: 'note', label: 'Note', type: 'text', required: false }
    const source = svg(binding + [
      '<text x="1" y="1" data-field="shop_name"></text>',
      '<text x="1" y="2" data-field="shop_address" data-width="100"></text>',
      '<text x="1" y="3" data-field="shop_phone"></text>',
      '<text x="1" y="4" data-field="slip_date"></text>',
      '<text x="1" y="5" data-field="note"></text>',
    ].join(''))
    const { drawing, issues } = inspectNativeSvg({ source, fields: [...fields, note] })
    expect(issues).toEqual([])
    expect(unboxedBindings(drawing!, [...fields, note])).toEqual(['shop_name', 'note'])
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
    expect(inspectNativeSvg({ source: under, fields }).issues).toEqual([])
    expect(over.length).toBeLessThan(SVG_SOURCE_MAX)
    expect(byteLength(over)).toBeGreaterThan(SVG_SOURCE_MAX)
    expect(inspectNativeSvg({ source: over, fields }).issues).toEqual([{ kind: 'size' }])
  })

  it('the save contract counts the same bytes', () => {
    const draft = (source: string) => ({ name: 'Big', fields, appValues: [], svg: source })
    expect(v.safeParse(createSvgTemplateSchema, draft(under)).success).toBe(true)
    expect(v.safeParse(createSvgTemplateSchema, draft(over)).issues?.[0]?.message).toBe('At most 256 KB of SVG')
  })
})
