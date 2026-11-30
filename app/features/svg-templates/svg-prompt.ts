/** Source handed to AI as plain text. */
export const SVG_PROMPT_RULES = [
  'Return the complete raw SVG only, starting with <svg and ending with </svg>. Omit Markdown fences, comments, and XML declarations.',
  'Use <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 WIDTH HEIGHT">. Choose whole-number dimensions from 200 to 2000. Use only flat text and self-closing rect, line, circle, ellipse, path, polygon, or polyline elements with numeric coordinates and hex colors. Use explicit x and y on each text element. Use font-size, font-weight (400 or 700), and text-anchor (start, middle, or end). Omit CSS, transforms, fonts, images, links, and external resources.',
  'Print each field label as separate plain text in the supplied language. Escape ampersands as &amp;. Draw background shapes and dividers before text so they cannot cover the values.',
  'Beside each label, including for optional fields, place exactly one empty <text x="420" y="180" data-field="FIELD_KEY"></text>. Substitute that field’s exact key for FIELD_KEY and choose coordinates for its row. Laundry inserts the value, units and currency. Leave the binding empty.',
  'Use only keys in the schema, plus the optional app values shop_name, slip_number, and slip_date, each at most once. Leave the Telegram QR to the app. Omit invented business details and extra fields.',
  'Before returning the SVG, check that every supplied key appears once next to its own label and every label and value has room inside the viewBox. Check a three-digit count, a decimal weight, a full phone number, and a currency total when those fields exist. Keep sample values out of the output.',
].join('\n')

export const SVG_GENERATION_LAYOUT = [
  'If a blank reference slip is provided, follow its proportions, sections, and visual style. Map its labels to the supplied schema and place any remaining fields in the nearest relevant section.',
  'Without a reference, choose a clean portrait receipt readable on a phone. Start around 600 SVG units wide with margins of about 24 units. Size the height to the rows. Use dark type, a light background, and simple dividers.',
  'Put the shop name and slip number or date at the top. Put customer details and phone just below, clothing counts and weight in the middle, service checkboxes next, and notes in a full-width row. Give the total its own prominent row at the bottom. Include only sections supported by the field list. Use each field’s label and type to choose its section, keeping the supplied order within each section.',
  'Within a row, place the label on the left and its value in a dedicated space on the right. Align numeric values to the right edge of that space. Give long names and free text a wide value area with the label above it if needed. Add vertical space for Khmer or long labels. Use a second column only when the labels and their values still fit comfortably.',
].join('\n')
