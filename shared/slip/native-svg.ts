import type { SlipData } from '#shared/contracts/slip-design'
import { CANVAS_MAX_SIDE, CANVAS_MIN_SIDE } from '#shared/contracts/slip-design'
import type { SvgAppValue, SvgSlipField } from '#shared/contracts/svg-slip-template'
import { byteLength, fieldSchemaProblem, SVG_SOURCE_MAX, SVG_SYSTEM_FIELDS } from '#shared/contracts/svg-slip-template'
import { formatMoney } from '#shared/format'
import { totalIn } from './currency'
import { formatSlipDate } from './fields'
import { fitText, LINE_HEIGHT } from './fit-text'
import type { TextBox } from './fit-text'
import type { SlipText } from './text'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const NUMERIC = /^-?(?:\d{1,5}(?:\.\d{1,4})?|\.\d{1,4})$/
const PAINT = /^(?:none|black|white|#[a-f\d]{3}|#[a-f\d]{6})$/i
const PAINT_ATTRS = ['fill', 'stroke', 'stroke-width']
const DRAWING: Record<string, string[]> = {
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry', ...PAINT_ATTRS],
  circle: ['cx', 'cy', 'r', ...PAINT_ATTRS],
  ellipse: ['cx', 'cy', 'rx', 'ry', ...PAINT_ATTRS],
  line: ['x1', 'y1', 'x2', 'y2', ...PAINT_ATTRS],
  path: ['d', ...PAINT_ATTRS],
  polygon: ['points', ...PAINT_ATTRS],
  polyline: ['points', ...PAINT_ATTRS],
}
const TEXT_ATTRS = ['x', 'y', 'fill', 'font-size', 'font-weight', 'text-anchor', 'data-field', 'data-width', 'data-lines']
/** At most this many lines in a text's box (D60). */
export const TEXT_LINES_MAX = 10
const TAG = /^<(\/?)([a-z][a-zA-Z]*)([^<>]*)>/
const ATTRIBUTE = /^\s+([a-zA-Z][a-zA-Z\d-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' }

interface Label {
  x: number
  y: number
  size: number
  bold: boolean
  fill: string
  anchor: string
  content: string
  field?: string
  /** Where the text must fit (D60); without one, it's drawn on one line as it is. */
  box?: TextBox
}

export interface SvgIssue {
  kind: 'format' | 'size' | 'empty' | 'schema' | 'canvas' | 'tag' | 'attribute' | 'value' | 'missing' | 'duplicate' | 'unknown' | 'appMissing' | 'unchosen'
  key?: string
}

interface ParsedSvg {
  width: number
  height: number
  parts: (string | Label)[]
}

type SvgInspection = { drawing: ParsedSvg, issues: SvgIssue[] } | { drawing?: undefined, issues: SvgIssue[] }

function parseAttributes(source: string) {
  const result = new Map<string, string>()
  let rest = source
  while (rest.trim()) {
    const match = ATTRIBUTE.exec(rest)
    if (!match || result.has(match[1]!)) return undefined
    result.set(match[1]!, (match[2] ?? match[3])!)
    rest = rest.slice(match[0].length)
  }
  return result
}

function decodeText(source: string) {
  if (/&(?!amp;|lt;|gt;|quot;|apos;)/.test(source)) return undefined
  if ([...source].some(character => character.charCodeAt(0) < 32 && !'\t\n\r'.includes(character))) return undefined
  return source.replace(/&(amp|lt|gt|quot|apos);/g, (_, key: string) => ENTITIES[key]!)
}

function validAttribute(key: string, value: string): boolean {
  if (key === 'fill' || key === 'stroke') return PAINT.test(value)
  if (key === 'd') return /^[Mm][MmLlHhVvCcSsQqTtAaZz\d.,+\s-]{1,4096}$/.test(value)
  if (key === 'points') return /^[\d.,+\s-]{1,4096}$/.test(value)
  if (key === 'data-field') return /^[a-z][a-z\d_]{0,39}$/.test(value)
  if (key === 'font-weight') return ['normal', 'bold', '400', '700'].includes(value)
  if (key === 'text-anchor') return ['start', 'middle', 'end'].includes(value)
  if (key === 'data-lines') return /^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= TEXT_LINES_MAX
  if (!NUMERIC.test(value)) return false
  const number = Number(value)
  if (key === 'font-size') return number >= 6 && number <= 200
  if (key === 'data-width') return number > 0 && number <= CANVAS_MAX_SIDE
  if (['width', 'height', 'rx', 'ry', 'r', 'stroke-width'].includes(key)) return number >= 0
  return true
}

interface InspectOptions {
  source: string
  fields: readonly SvgSlipField[]
  /**
   * The template's chosen app values (D57): each needs a binding (`appMissing`), and a binding of one
   * not chosen is `unchosen`. Absent when drawing a saved version: any app binding draws.
   */
  appValues?: readonly SvgAppValue[]
}

/** Parse the accepted subset and rebuild shapes from allowed attributes. Pasted markup is never emitted. */
export function inspectNativeSvg(options: InspectOptions): SvgInspection {
  const { source, fields, appValues } = options
  const failure = (issue: SvgIssue): SvgInspection => ({ issues: [issue] })
  if (fieldSchemaProblem(fields)) return failure({ kind: 'schema' })
  if (!source.trim()) return failure({ kind: 'empty' })
  if (byteLength(source) > SVG_SOURCE_MAX) return failure({ kind: 'size' })
  const root = /^<svg(\s[^<>]*?)>/.exec(source.trim())
  if (!root) return failure({ kind: 'format' })
  const rootAttrs = parseAttributes(root[1]!)
  if (!rootAttrs || [...rootAttrs.keys()].some(key => !['xmlns', 'viewBox', 'width', 'height'].includes(key))) return failure({ kind: 'format' })
  if (rootAttrs.has('xmlns') && rootAttrs.get('xmlns') !== SVG_NAMESPACE) return failure({ kind: 'format' })
  const box = rootAttrs.get('viewBox')?.trim().split(/[\s,]+/)
  if (!box || box.length !== 4 || box.some(value => !/^\d+$/.test(value))) return failure({ kind: 'canvas' })
  const [x, y, width, height] = box.map(Number) as [number, number, number, number]
  if (x || y || [width, height].some(side => side < CANVAS_MIN_SIDE || side > CANVAS_MAX_SIDE)) return failure({ kind: 'canvas' })

  const stack: string[] = []
  const parts: ParsedSvg['parts'] = []
  const seen = new Set<string>()
  const acceptedFields = new Set([...fields.map(field => field.key), ...SVG_SYSTEM_FIELDS])
  let rest = source.trim().slice(root[0].length).trimStart()
  let nodes = 0
  while (rest !== '</svg>') {
    if (++nodes > 1000) return failure({ kind: 'size' })
    const tag = TAG.exec(rest)
    if (!tag) return failure({ kind: 'format' })
    const [, slash, name = '', tail = ''] = tag
    rest = rest.slice(tag[0].length).trimStart()
    const selfClosing = tail.endsWith('/')
    if (slash) {
      if (tail.trim() || stack.pop() !== name) return failure({ kind: 'format' })
      continue
    }
    if (stack.length && stack.at(-1) !== 'g') return failure({ kind: 'format' })
    const allowed = name === 'g' ? [] : name === 'text' ? TEXT_ATTRS : Object.hasOwn(DRAWING, name) ? DRAWING[name] : undefined
    if (!allowed) return failure({ kind: 'tag', key: name })
    const attrs = parseAttributes(selfClosing ? tail.slice(0, -1) : tail)
    if (!attrs) return failure({ kind: 'format' })
    for (const [key, value] of attrs) {
      if (!allowed.includes(key)) return failure({ kind: 'attribute', key })
      if (!validAttribute(key, value)) return failure({ kind: 'value', key })
    }
    if (name === 'text') {
      const end = selfClosing ? 0 : rest.indexOf('</text>')
      if (end < 0) return failure({ kind: 'format' })
      const rawText = rest.slice(0, end)
      if (rawText.includes('<') || !attrs.has('x') || !attrs.has('y')) return failure({ kind: 'format' })
      const content = decodeText(rawText.trim())
      if (content === undefined || [...content].length > 200) return failure({ kind: 'format' })
      if (!selfClosing) rest = rest.slice(end + '</text>'.length).trimStart()
      // A number of lines needs the width they wrap at.
      if (attrs.has('data-lines') && !attrs.has('data-width')) return failure({ kind: 'value', key: 'data-lines' })
      const field = attrs.get('data-field')
      if (field) {
        if (!acceptedFields.has(field)) return failure({ kind: 'unknown', key: field })
        if (seen.has(field)) return failure({ kind: 'duplicate', key: field })
        seen.add(field)
      }
      parts.push({
        x: Number(attrs.get('x')),
        y: Number(attrs.get('y')),
        size: Number(attrs.get('font-size') ?? 24),
        bold: ['bold', '700'].includes(attrs.get('font-weight') ?? ''),
        fill: attrs.get('fill') ?? 'black',
        anchor: attrs.get('text-anchor') ?? 'start',
        content,
        field,
        box: attrs.has('data-width') ? { width: Number(attrs.get('data-width')), lines: Number(attrs.get('data-lines') ?? 1) } : undefined,
      })
      continue
    }
    if (name !== 'g') {
      const attributes = [...attrs].map(([key, value]) => ' ' + key + '="' + value + '"').join('')
      parts.push('<' + name + attributes + '/>')
    }
    if (!selfClosing) stack.push(name)
    if (stack.length > 20) return failure({ kind: 'size' })
  }
  if (stack.length) return failure({ kind: 'format' })
  if (!parts.length) return failure({ kind: 'empty' })
  const issues: SvgIssue[] = fields.filter(field => !seen.has(field.key)).map(field => ({ kind: 'missing', key: field.key }))
  if (appValues) {
    for (const value of appValues) {
      if (!seen.has(value)) issues.push({ kind: 'appMissing', key: value })
    }
    for (const value of SVG_SYSTEM_FIELDS) {
      if (seen.has(value) && !appValues.includes(value)) issues.push({ kind: 'unchosen', key: value })
    }
  }
  return { drawing: { width, height, parts }, issues }
}

function fieldText(key: string, fields: readonly SvgSlipField[], data: SlipData): string {
  switch (key) {
    case 'shop_name': return data.shop.name
    // The profile (D56): empty, and missing on slips saved before it, draw nothing.
    case 'shop_phone': return data.shop.phone ?? ''
    case 'shop_phone_2': return data.shop.phone2 ?? ''
    case 'shop_address': return data.shop.address ?? ''
    case 'shop_contact': return data.shop.contact ?? ''
    case 'shop_note': return data.shop.note ?? ''
    case 'slip_number': return data.order.code ?? ''
    case 'slip_date': return data.order.date ? formatSlipDate(data.order.date) : ''
    // The total in each currency (D56): the slip's own, the other at the rate it was saved with.
    case 'total_khr':
    case 'total_usd': {
      const currency = key === 'total_khr' ? 'KHR' : 'USD'
      const amount = totalIn(currency, { amount: data.order.amount, currency: data.shop.currency, rate: data.shop.exchangeRate ?? null })
      return amount === null ? '' : formatMoney(amount, currency)
    }
  }
  const field = fields.find(field => field.key === key)
  if (!field) return ''
  if (field.type === 'phone') return data.order.phone ?? ''
  if (field.type === 'money') return data.order.amount === null ? '' : formatMoney(data.order.amount, data.shop.currency)
  const value = Object.hasOwn(data.values, key) ? data.values[key] : undefined
  if (value === true) return 'X'
  if (value === undefined || value === false) return ''
  if (field.type === 'weight') return String(value) + ' kg'
  return String(value)
}

interface DrawOptions {
  drawing: ParsedSvg
  fields: readonly SvgSlipField[]
  data: SlipData
  text: SlipText
}

/** Each text's value fitted into its box (D60); an empty value has nothing to draw. */
function fittedTexts(options: DrawOptions) {
  const { drawing, fields, data, text } = options
  return drawing.parts.map((part) => {
    if (typeof part === 'string') return part
    const value = part.field ? fieldText(part.field, fields, data) : part.content
    const style = { size: part.size, bold: part.bold }
    return { part, fitted: value ? fitText({ value, box: part.box, style, text }) : undefined }
  })
}

export function drawNativeSvg(options: DrawOptions) {
  const { drawing, text } = options
  const { width, height } = drawing
  const markup = fittedTexts(options).map((item) => {
    if (typeof item === 'string') return item
    const { part, fitted } = item
    if (!fitted) return ''
    const style = { size: fitted.size, bold: part.bold }
    // Each line is anchored on its own; the next baseline is a line height lower.
    const lines = fitted.lines.map((line, index) => {
      const offset = part.anchor === 'start' ? 0 : text.advance(line, style) / (part.anchor === 'middle' ? 2 : 1)
      return text.paths(line, style, part.x - offset, part.y + index * fitted.size * LINE_HEIGHT)
    })
    return '<g fill="' + part.fill + '">' + lines.join('') + '</g>'
  }).join('')
  return [
    '<svg xmlns="' + SVG_NAMESPACE + '" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">',
    '<rect width="' + width + '" height="' + height + '" fill="white"/>',
    markup,
    '</svg>',
  ].join('')
}

/** The bindings whose value didn't fit its box and ends in `…` (D60): the counter says so before Save. */
export function shortenedBindings(options: DrawOptions): string[] {
  return fittedTexts(options).flatMap(item => typeof item !== 'string' && item.fitted?.cut && item.part.field ? [item.part.field] : [])
}

/** The app values whose length is the shop's to choose (D56). */
const OPEN_LENGTH_VALUES: readonly string[] = ['shop_name', 'shop_address', 'shop_contact', 'shop_note']

/**
 * The bindings of values of open length (the shop's name, address, contact and note, and Text
 * fields) drawn without `data-width` (D60): a long value runs past the design. The editor warns;
 * it doesn't block Publish, so versions published before D60 still activate and draw.
 */
export function unboxedBindings(drawing: ParsedSvg, fields: readonly SvgSlipField[]): string[] {
  const open = new Set([...OPEN_LENGTH_VALUES, ...fields.flatMap(field => field.type === 'text' ? [field.key] : [])])
  return drawing.parts.flatMap(part => typeof part !== 'string' && part.field && !part.box && open.has(part.field) ? [part.field] : [])
}
