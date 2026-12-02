import { initWasm, Resvg } from '@resvg/resvg-wasm'
import type { SlipData, SlipDesign } from '#shared/contracts/slip-design'
import { drawNativeSvg, inspectNativeSvg } from '#shared/slip/native-svg'
import { svgTemplateFields } from '#shared/slip/svg-template-design'
import { createSlipText } from '#shared/slip/text'
import type { SlipText } from '#shared/slip/text'
import { legacySlipNotRendered } from './templates.errors'
import { khmerBold, khmerRegular, resvgWasm } from './templates.assets.mjs'

/**
 * A saved slip as the customer's PNG (D49): the shared SVG builder fills the template's SVG, text
 * already as glyph paths shaped by fontkit, and resvg (WebAssembly) only rasterises it, with no
 * fonts. The PNG is the viewBox's size, pixel for pixel. The build bundles the WebAssembly and the
 * fonts (`templates.assets.mjs`).
 */

let ready: Promise<void> | undefined
let slipText: SlipText | undefined

/** Starts resvg once per Worker instance; a failed start is retried by the next render. */
function loadResvg(): Promise<void> {
  ready ??= initWasm(resvgWasm).catch((error: unknown) => {
    ready = undefined
    throw error
  })
  return ready
}

/** The text shaper on the server's own font files: the same bytes the browser loads. */
export function serverSlipText(): SlipText {
  slipText ??= createSlipText({ regular: khmerRegular, bold: khmerBold })
  return slipText
}

interface RenderInput {
  design: SlipDesign
  data: SlipData
}

/**
 * The filled slip's SVG. Only SVG templates are drawn: a slip saved on a retired artwork or HTML
 * template is served from its stored image (plan §4), so drawing one is an error.
 */
export function renderSlipSvg(input: RenderInput): string {
  const { design, data } = input
  if (design.svgSource === undefined) throw legacySlipNotRendered()
  const fields = svgTemplateFields(design)
  const { drawing, issues } = inspectNativeSvg({ source: design.svgSource, fields })
  if (!drawing || issues.length) throw new Error('Published SVG is invalid')
  return drawNativeSvg({ drawing, fields, data, text: serverSlipText() })
}

/** The slip as a PNG at the SVG's size. */
export async function renderSlipPng(input: RenderInput): Promise<Uint8Array<ArrayBuffer>> {
  const svg = renderSlipSvg(input)
  await loadResvg()
  const resvg = new Resvg(svg, { font: { loadSystemFonts: false } })
  try {
    const rendered = resvg.render()
    try {
      // A copy that owns a plain ArrayBuffer (Response and FormData need one), not WebAssembly memory.
      return new Uint8Array(rendered.asPng())
    }
    finally {
      rendered.free()
    }
  }
  finally {
    resvg.free()
  }
}
