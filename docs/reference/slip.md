# Slip helpers

← [Reference](./README.md) · Plan: [paper slip plan](../plan.md) · Decisions: [D49](../decisions.md#d49-a-standalone-svg-slip-template), [D53](../decisions.md#d53-the-owners-form-in-counter-order) · Contract: [svg-slip-template.md](./svg-slip-template.md)

How a slip template is stored, checked, filled and drawn. One path runs in the browser and on the server, so the preview, the saved PNG and Telegram show the same slip.

```text
SvgTemplateDraft (fields + SVG) ─► svgTemplateDesign ─► SlipDesign (stored in each version)
SlipDesign ─► svgTemplateFields ─► inspectNativeSvg ─► drawing + issues
drawing + SlipData + SlipText ─► drawNativeSvg ─► filled SVG ─► browser: preview  ·  server: renderSlipPng ─► PNG
```

## The stored design (`shared/slip/svg-template-design.ts`)

`svgTemplateDesign(draft)` turns the editor's fields and SVG into the `SlipDesign` a version stores: `svgSource` holds the SVG, and each field becomes an element (`number`, `textField`, `checkbox`, `phone`, `amount`) whose id is the field's key. `svgTemplateFields(design)` reads the fields back. The owner's form, the value checks and the saved values all work on these elements.

`SlipDesign` (`shared/contracts/slip-design.ts`) is also the type of the versions that slips were saved on before cutover. Their artwork and HTML parts are only data now ([plan §4](../plan.md#4-cutover)).

## Checking and drawing the SVG (`shared/slip/native-svg.ts`)

```ts
import { drawNativeSvg, inspectNativeSvg } from '#shared/slip/native-svg'
import { svgTemplateFields } from '#shared/slip/svg-template-design'

const fields = svgTemplateFields(design)
const { drawing, issues } = inspectNativeSvg(design.svgSource!, fields)
const svg = drawing && !issues.length ? drawNativeSvg({ drawing, fields, data, text }) : undefined
```

- `issues` are `{ kind, key? }`: a format, size or canvas problem, a tag or attribute outside the allowed set, a field that is missing, bound twice or unknown. The editor shows each in plain words (`svgTemplates.problems.*`); Publish needs none.
- `drawNativeSvg` puts each value in its `data-field` text as glyph paths (no fonts in the output), with the shop name, slip number and date as system fields.

## Text (`shared/slip/text.ts`)

`createSlipText({ regular, bold })` shapes text with fontkit on the bundled Noto Sans Khmer files. The server builds it once (`serverSlipText()`); the browser loads the same files through `useSlipText(enabled?)`, which answers `{ text, failed, reload }`.

## Values (`shared/slip/values.ts`)

- `checkFill(design, fill)`: the problems with the owner's values, by field key (`required`, `range`, `decimals`, `whole`, `tooLong`, `invalidPhone`, `invalid`). The form and the server run the same check.
- `cleanValues(design, values)`: only the design's own keys, without empty text or unticked boxes. This is what a slip stores.

## Rendering on the server (`server/features/templates/templates.render.ts`)

`renderSlipPng({ design, data })` draws the filled SVG and rasterises it with resvg (WebAssembly compiled by the build) at the viewBox's size. A design from before cutover is refused with `410 SLIP_IMAGE_MISSING`: its slips are served from their stored images. The saved PNG is written once per slip (`savedReceiptPng`, orders feature) and reused by the slip page and Telegram.

## The laundry item list (`shared/slip/items.ts`)

The items catalog fields come from ([D42](../decisions.md#d42-the-laundry-item-list-for-intake-fields)): the template editor's **Add field → Catalog** and the Catalog page use it, so an item has the same field key and label in every template. Labels and kinds only: nothing is priced ([D44](../decisions.md#d44-the-owner-fills-the-slip-the-platform-owns-everything-else)).

```ts
import { INTAKE_ITEMS, intakeFieldId } from '#shared/slip/items'

const shirt = INTAKE_ITEMS.find(item => item.key === 'shirt')! // { key: 'shirt', label: 'Shirt', group: 'tops', kind: 'count' }
const key = intakeFieldId(shirt) // 'shirt_count'
```

- `kind`: `count` (pieces), `weight` (kg, two decimals), `checkbox` (a service) or `text` (free text: `received_by`, `other`, `note`).
- Field key: `<key>_count` for a count, the key for everything else.
- To add an item, append it to `INTAKE_ITEMS` with a new key. Never rename or reuse a key: published templates refer to it.

## Tests

- `shared/slip/tests/native-svg.test.ts`: what the SVG may contain, each issue, and the filled drawing.
- `shared/slip/tests/text.test.ts`: fontkit shapes like HarfBuzz (harfbuzzjs) on Khmer and mixed lines, regular and bold. Fails on a fontkit or font upgrade that breaks Khmer.
- `server/features/templates/tests/templates.workers.test.ts`: the renderer starts and draws a Khmer slip under the Workers rule (no WebAssembly compiled at run time), and refuses a pre-cutover design.
