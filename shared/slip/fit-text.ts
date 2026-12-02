import type { SlipText, TextStyle } from './text'

/** The space a template gives a text (D60): `data-width` from its anchor, and at most `data-lines` lines. */
export interface TextBox {
  width: number
  lines: number
}

export interface FittedText {
  lines: string[]
  /** The font size the lines are drawn at: the text's own, or smaller to fit. */
  size: number
  /** True when the text still didn't fit and its end was replaced by `…`. */
  cut: boolean
}

/** A text may shrink to 75% of its size, in steps of 5%, before it's cut. */
const SCALES = [1, 0.95, 0.9, 0.85, 0.8, 0.75]
/** From one line's baseline to the next, as a multiple of the font size. */
export const LINE_HEIGHT = 1.25
const ELLIPSIS = '…'

/**
 * A character with the marks that belong to it. Khmer's coeng (U+17D2) joins the next consonant
 * under the one before, so a break never falls between them. A fixed rule, not `Intl.Segmenter`:
 * each runtime ships its own ICU, and the browser's preview and the Worker's PNG must break alike.
 */
const COENG = String.fromCharCode(0x17D2)
const JOINERS = String.fromCharCode(0x200C, 0x200D)
const ZWSP = String.fromCharCode(0x200B)
const CLUSTER = new RegExp('.(?:' + COENG + '.|[\\p{M}' + JOINERS + '])*', 'gsu')
/** Where a line prefers to break: after a space, or a zero-width space (Khmer's word separator). */
const BREAK = new RegExp('[\\s' + ZWSP + ']', 'u')
const ZERO_WIDTH_SPACE = new RegExp(ZWSP, 'gu')

/** A line as drawn: zero-width spaces only mark breaks, and spaces at either end don't print. */
function clean(text: string): string {
  return text.replace(ZERO_WIDTH_SPACE, '').trim()
}

/** The ends of the clusters, as string indexes. */
function clusterEnds(text: string): number[] {
  return [...text.matchAll(CLUSTER)].map(match => match.index + match[0].length)
}

/** The most clusters (at least one) whose `measure`d prefix fits. Width grows with the prefix. */
function mostThatFit(ends: number[], fits: (end: number) => boolean): number {
  let low = 1
  let high = ends.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (fits(ends[middle - 1]!)) low = middle
    else high = middle - 1
  }
  return low
}

/** Where the first line of `text` ends: at its last space that fits, or else between two clusters. */
function lineEnd(text: string, fits: (line: string) => boolean): number {
  if (fits(clean(text))) return text.length
  const ends = clusterEnds(text)
  const end = ends[mostThatFit(ends, index => fits(clean(text.slice(0, index)))) - 1]!
  if (BREAK.test(text[end] ?? '')) return end
  const head = text.slice(0, end)
  for (let index = head.length - 1; index > 0; index--) {
    if (BREAK.test(head[index]!)) return index + 1
  }
  return end
}

/** The text in lines, or `undefined` when it needs more than `max`, or a cluster is wider than a line. */
function wrap(text: string, fits: (line: string) => boolean, max: number): string[] | undefined {
  const lines: string[] = []
  let rest = text.trim()
  while (rest) {
    if (lines.length === max) return undefined
    const end = lineEnd(rest, fits)
    const line = clean(rest.slice(0, end))
    if (!fits(line)) return undefined
    lines.push(line)
    rest = rest.slice(end).trimStart()
  }
  return lines
}

/**
 * Fits a value into its box (D60): one line if it fits; wrapped at spaces, then between clusters,
 * up to the box's lines; the same at a smaller size, down to 75%; and last, cut with `…`. A text
 * without a box is drawn as it is, as before D60.
 */
export function fitText(options: { value: string, box?: TextBox, style: TextStyle, text: Pick<SlipText, 'advance'> }): FittedText {
  const { value, box, style, text } = options
  if (!box) return { lines: [value], size: style.size, cut: false }
  const sizedFit = (scale: number) => {
    const size = Math.round(style.size * scale * 100) / 100
    return { size, fits: (line: string) => text.advance(line, { ...style, size }) <= box.width }
  }
  for (const scale of SCALES) {
    const { size, fits } = sizedFit(scale)
    const lines = wrap(value, fits, box.lines)
    if (lines) return { lines, size, cut: false }
  }
  // At the smallest size: the lines that fit, and the last one ends with `…`. A cluster wider than a
  // line ends the lines early: it's cut on the last.
  const { size, fits } = sizedFit(SCALES.at(-1)!)
  const lines: string[] = []
  let rest = value.trim()
  while (lines.length < box.lines - 1) {
    const end = lineEnd(rest, fits)
    const line = clean(rest.slice(0, end))
    if (!fits(line)) break
    lines.push(line)
    rest = rest.slice(end).trimStart()
  }
  const ends = clusterEnds(rest)
  const withEllipsis = (end: number) => clean(rest.slice(0, end)) + ELLIPSIS
  const count = ends.length && fits(withEllipsis(ends[0]!)) ? mostThatFit(ends, end => fits(withEllipsis(end))) : 0
  lines.push(count ? withEllipsis(ends[count - 1]!) : ELLIPSIS)
  return { lines, size, cut: true }
}
