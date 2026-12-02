import type { SvgAppValue } from '#shared/contracts/svg-slip-template'

/** What each app value prints, for the AI (D57). English: the prompt is handed to AI as plain text. */
const APP_VALUE_MEANING: Record<SvgAppValue, string> = {
  shop_name: 'the shop’s name, the largest text at the top',
  shop_phone: 'the shop’s phone number, beneath the name',
  shop_phone_2: 'the shop’s second phone number, beside or beneath the first',
  shop_address: 'the shop’s address, beneath the name',
  shop_contact: 'the shop’s Telegram or Facebook account, beneath the name',
  shop_note: 'a footer line across the bottom, such as how long clothes are kept',
  slip_number: 'the slip’s code, near the top',
  slip_date: 'the slip’s date, near the top',
  total_khr: 'the total in riel, beside the total field',
  total_usd: 'the total in dollars, beside the total field',
}

/** The rules handed to AI as plain text, with only the app values the template prints. */
export function svgPromptRules(appValues: readonly SvgAppValue[]): string {
  // The app values whose length is the shop's to choose: each needs a box (D60).
  const openLength = appValues.filter(value => ['shop_name', 'shop_address', 'shop_contact', 'shop_note'].includes(value))
  const values = appValues.length
    ? [
        'Also place exactly one empty binding for each of these app values, which Laundry fills in: ' + appValues.map(value => `${value} (${APP_VALUE_MEANING[value]})`).join('; ') + '. Give each a value area without a label, unless a short label helps, and room for a long value.',
        'Use no other app values. Never type a shop’s name, phone, address, social account, or footer note as plain text: those come only from the bindings above.',
      ]
    : ['This slip prints no shop details, slip number, or date. Never type a shop’s name, phone, address, social account, or footer note as plain text.']
  return [
    'Return the complete raw SVG only, starting with <svg and ending with </svg>. Omit Markdown fences, comments, and XML declarations.',
    'Use <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 WIDTH HEIGHT">. Choose whole-number dimensions from 200 to 2000. Use only flat text and self-closing rect, line, circle, ellipse, path, polygon, or polyline elements with numeric coordinates and hex colors. Use explicit x and y on each text element. Use font-size, font-weight (400 or 700), and text-anchor (start, middle, or end). Omit CSS, transforms, fonts, images, links, and external resources.',
    'Print each field label as separate plain text in the supplied language. Escape ampersands as &amp;. Draw background shapes and dividers before text so they cannot cover the values.',
    'Beside each label, including for optional fields, place exactly one empty <text x="420" y="180" data-field="FIELD_KEY"></text>. Substitute that field’s exact key for FIELD_KEY and choose coordinates for its row. Laundry inserts the value, units and currency. Leave the binding empty.',
    ...values,
    'Give every binding whose length varies (each text field' + openLength.map(value => ', ' + value).join('') + ') a box: data-width="W" is the widest the value may draw, measured from x in the direction of its text-anchor, and data-lines="N" (1 to 10, default 1) is how many lines it may wrap to, each 1.25 × font-size below the one before. Make W reach the edge of the value’s own area, not past it, and leave room below for every line. Laundry wraps a long value, shrinks it to at most 75%, and only then cuts it with an ellipsis.',
    'Use only the keys in the schema and its appValues, each exactly once. Leave the Telegram QR to the app. Omit invented business details and extra fields.',
    'Before returning the SVG, check that every supplied key and app value appears once in its place and every label and value has room inside the viewBox. Check a three-digit count, a decimal weight, a full phone number, and a currency total when those fields exist. Keep sample values out of the output.',
  ].join('\n')
}

export const SVG_GENERATION_LAYOUT = [
  'If a blank reference slip is provided, follow its proportions, sections, and visual style. Map its labels to the supplied schema and place any remaining fields in the nearest relevant section.',
  'Without a reference, choose a clean portrait receipt readable on a phone. Start around 600 SVG units wide with margins of about 24 units. Size the height to the rows. Use dark type, a light background, and simple dividers.',
  'Put the app values where their descriptions say. Put customer details and phone near the top, clothing counts and weight in the middle, service checkboxes next, and notes in a full-width row. Give the total its own prominent row at the bottom. Include only sections supported by the field list and app values. Use each field’s label and type to choose its section, keeping the supplied order within each section.',
  'Within a row, place the label on the left and its value in a dedicated space on the right. Align numeric values to the right edge of that space. Give long names and free text a wide value area with the label above it if needed. Add vertical space for Khmer or long labels. Use a second column only when the labels and their values still fit comfortably.',
].join('\n')
