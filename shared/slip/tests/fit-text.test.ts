import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fitText } from '#shared/slip/fit-text'
import { createSlipText } from '#shared/slip/text'

// D60: a value of open length fits the box its template gives it, the same way in the browser's
// preview and the Worker's PNG.

/** Every character is half the font size wide: 10 characters at size 20 are 100 wide. */
const monospace = { advance: (line: string, style: { size: number }) => [...line].length * style.size / 2 }
const style = { size: 20, bold: false }
const fit = (value: string, width: number, lines = 1) => fitText({ value, box: { width, lines }, style, text: monospace })

describe('fitting a value into its box', () => {
  it('draws a value without a box as it is, however long', () => {
    const value = 'x'.repeat(200)
    expect(fitText({ value, style, text: monospace })).toEqual({ lines: [value], size: 20, cut: false })
  })

  it('keeps a value that fits on one line at its size', () => {
    expect(fit('St 271', 100)).toEqual({ lines: ['St 271'], size: 20, cut: false })
  })

  it('wraps at spaces before shrinking, up to the box\'s lines', () => {
    expect(fit('Chak Angre Phnom Penh', 120, 2)).toEqual({ lines: ['Chak Angre', 'Phnom Penh'], size: 20, cut: false })
  })

  it('shrinks down to 75% before it cuts', () => {
    // 12 characters: 120 wide at 20; 105 fits at 17.5 (85%).
    expect(fit('Chak Angre 1', 105)).toEqual({ lines: ['Chak Angre 1'], size: 17, cut: false })
  })

  it('cuts with … at 75% when it still doesn\'t fit, and says so', () => {
    // At 15 a character is 7.5 wide: 100 holds 13.
    const fitted = fit('Chak Angre Leu, Mean Chey, Phnom Penh, Cambodia', 100, 2)
    expect(fitted).toEqual({ lines: ['Chak Angre', 'Leu, Mean Ch…'], size: 15, cut: true })
  })

  it('breaks a word longer than the line between characters', () => {
    // 7 a line at 20 isn't enough for 16 in two lines; 8 a line at 18 is.
    expect(fit('abcdefghijklmnop', 75, 2)).toEqual({ lines: ['abcdefgh', 'ijklmnop'], size: 18, cut: false })
  })

  it('treats a zero-width space as a break that doesn\'t print', () => {
    expect(fit('ផ្ទះលេខ' + String.fromCharCode(0x200B) + 'ផ្លូវ', 80, 2).lines).toEqual(['ផ្ទះលេខ', 'ផ្លូវ'])
  })

  it('never breaks between a coeng and the consonant it joins', () => {
    // ស្រី is one cluster of 4 characters: it shrinks until 4 fit (15), never splits after ្ at 3.
    expect(fit('ស្រីស្រី', 30, 3)).toEqual({ lines: ['ស្រី', 'ស្រី'], size: 15, cut: false })
  })

  it('shrinks rather than let one cluster run past a line', () => {
    expect(fit('abc', 25, 3)).toEqual({ lines: ['ab', 'c'], size: 20, cut: false })
    expect(fit('ស្រី', 20, 3)).toMatchObject({ lines: ['…'], cut: true })
  })
})

describe('fitting with the slip fonts', () => {
  const font = (name: string) => new Uint8Array(readFileSync(fileURLToPath(new URL(`../../../server/features/templates/fonts/${name}`, import.meta.url))))
  const text = createSlipText({ regular: font('NotoSansKhmer-Regular.ttf'), bold: font('NotoSansKhmer-Bold.ttf') })

  it.each([
    'Chak Angre, Phnom Penh, Cambodia',
    'ផ្ទះលេខ១២ ផ្លូវ២៧១ សង្កាត់ចាក់អង្រែ ខណ្ឌមានជ័យ ភ្នំពេញ',
    'សង្កាត់ចាក់អង្រែលើខណ្ឌមានជ័យរាជធានីភ្នំពេញ',
  ])('every line of %s is inside the box', (value) => {
    const fitted = fitText({ value, box: { width: 170, lines: 2 }, style: { size: 14, bold: false }, text })
    expect(fitted.lines.length).toBeLessThanOrEqual(2)
    for (const line of fitted.lines) expect(text.advance(line, { size: fitted.size, bold: false })).toBeLessThanOrEqual(170)
    if (!fitted.cut) expect(fitted.lines.join('').replace(/\s/g, '')).toBe(value.replace(/\s/g, ''))
  })
})
