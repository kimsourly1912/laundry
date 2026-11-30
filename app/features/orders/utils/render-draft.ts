import khmerBoldUrl from '~~/server/features/templates/fonts/NotoSansKhmer-Bold.ttf?url'
import khmerRegularUrl from '~~/server/features/templates/fonts/NotoSansKhmer-Regular.ttf?url'
import layoutUrl from 'satori/layout.wasm?url'
import satori, { init } from 'satori/standalone'
import type { Font } from 'satori/standalone'
import type { SlipData, SlipDesign } from '#shared/contracts/slip-design'
import { slipTree } from '#shared/html-slip/build'
import type { SlipImageData } from '#shared/html-slip/build'
import { checkHtml } from '#shared/html-slip/catalog'
import { imagesIn } from '#shared/html-slip/parse'

let fonts: Promise<Font[]> | undefined

async function readBytes(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Slip asset failed to load (${response.status})`)
  return response.arrayBuffer()
}

function loadFonts() {
  fonts ??= Promise.all([readBytes(khmerRegularUrl), readBytes(khmerBoldUrl), init(layoutUrl)])
    .then(([regular, bold]): Font[] => [
      { name: 'Slip', data: regular, weight: 400, style: 'normal' },
      { name: 'Slip', data: bold, weight: 700, style: 'normal' },
    ])
    .catch((error: unknown) => {
      fonts = undefined
      throw error
    })
  return fonts
}

async function readImage(url: string): Promise<SlipImageData> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Slip image failed to load (${response.status})`)
  const blob = await response.blob()
  const reader = new FileReader()
  const data = await new Promise<string>((resolve, reject) => {
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  return { type: blob.type, data }
}

/** Loads template assets once. The returned renderer only works with in-memory draft values. */
export async function prepareHtmlDraft(design: SlipDesign, imageHref: (id: string) => string) {
  const { nodes } = checkHtml(design.html ?? '', design)
  const [loadedFonts, entries] = await Promise.all([
    loadFonts(),
    Promise.all(imagesIn(nodes).map(async id => [id, await readImage(imageHref(id))] as const)),
  ])
  const images = new Map(entries)
  return (data: SlipData) => satori(slipTree({ nodes, design, data, images }) as never, {
    width: design.width,
    height: design.height,
    fonts: loadedFonts,
  })
}
