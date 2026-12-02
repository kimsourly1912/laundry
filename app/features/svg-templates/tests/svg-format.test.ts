import { describe, expect, it } from 'vitest'
import { inspectNativeSvg } from '#shared/slip/native-svg'
import { formatSvg } from '../svg-format'

const fields = [{ key: 'name', label: 'Name', type: 'text' as const, required: false }]

describe('formatSvg', () => {
  it('puts one element per line, indented, and keeps text as written', () => {
    const source = '<svg viewBox="0 0 400 300"><g><rect x="0" y="0" width="10" height="10"/><text x="4" y="20">Hello <tspan>world</tspan></text></g><text x="4" y="40" data-field="name"></text></svg>'
    expect(formatSvg(source)).toBe([
      '<svg viewBox="0 0 400 300">',
      '  <g>',
      '    <rect x="0" y="0" width="10" height="10"/>',
      '    <text x="4" y="20">Hello <tspan>world</tspan></text>',
      '  </g>',
      '  <text x="4" y="40" data-field="name"></text>',
      '</svg>',
    ].join('\n'))
  })

  it('is stable and leaves the drawing the same', () => {
    const source = '<svg viewBox="0 0 400 300">\n<rect x="0" y="0" width="10" height="10" fill="#fff"/>  <text x="4" y="40" data-field="name"></text></svg>'
    const once = formatSvg(source)
    expect(formatSvg(once)).toBe(once)
    expect(inspectNativeSvg({ source: once, fields })).toEqual(inspectNativeSvg({ source, fields }))
  })

  it('leaves text that isn’t SVG alone', () => {
    expect(formatSvg('not svg')).toBe('not svg')
  })
})
