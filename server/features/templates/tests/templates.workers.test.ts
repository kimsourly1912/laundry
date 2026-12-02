import { describe, expect, it } from 'vitest'
import { blankDesign } from '#shared/contracts/slip-design'
import type { SlipData } from '#shared/contracts/slip-design'
import { counterDesign } from '#server/tests/support/slips'
// The modules the build compiles, loaded first as in the Worker's bundle.
import '#server/features/templates/templates.assets.mjs'

// Cloudflare Workers compile no WebAssembly at run time: only modules compiled by the build
// (`?module`) can be instantiated. This file applies the same rule in Node while the renderer
// starts, and draws an SVG slip with Khmer text.

const real = {
  Module: WebAssembly.Module,
  compile: WebAssembly.compile,
  instantiate: WebAssembly.instantiate,
  compileStreaming: WebAssembly.compileStreaming,
  instantiateStreaming: WebAssembly.instantiateStreaming,
}

function compiledAtRunTime(): never {
  throw new Error('WebAssembly compiled at run time (forbidden on Workers)')
}

/** Runs `draw` under the Workers rule. */
async function onWorkers<T>(draw: () => Promise<T>): Promise<T> {
  // A Proxy keeps `instanceof WebAssembly.Module` working for the build's own modules.
  WebAssembly.Module = new Proxy(real.Module, { construct: compiledAtRunTime })
  WebAssembly.compile = compiledAtRunTime
  WebAssembly.compileStreaming = compiledAtRunTime
  WebAssembly.instantiateStreaming = compiledAtRunTime
  WebAssembly.instantiate = ((source: WebAssembly.Module, imports?: WebAssembly.Imports) =>
    source instanceof real.Module ? real.instantiate(source, imports) : compiledAtRunTime()) as typeof WebAssembly.instantiate
  try {
    return await draw()
  }
  finally {
    Object.assign(WebAssembly, real)
  }
}

// The renderer loads under the rule too: a Worker loads it on the first request.
const { renderSlipPng } = await onWorkers(() => import('#server/features/templates/templates.render'))

const data: SlipData = {
  values: { name: 'ដារ៉ា Dara', shirt: 3, wash: true },
  order: { code: 'K7M4Q', date: '2026-11-19', phone: '012345678', amount: 13500, paid: null },
  shop: { name: 'បោកអ៊ុត ស្ត្រី', phone: null, address: null, logoImageId: null, currency: 'KHR' },
}

describe('the slip renderer on Workers', () => {
  it('draws an SVG slip with Khmer text and makes its PNG', async () => {
    // The first render starts resvg, once per instance.
    const png = await onWorkers(() => renderSlipPng({ design: counterDesign(), data }))
    expect([...png.slice(0, 4)]).toEqual([137, 80, 78, 71])
    expect(png.length).toBeGreaterThan(1000)
  })

  it('refuses a design from before cutover (410 SLIP_IMAGE_MISSING): its slips are served from stored images', async () => {
    await expect(renderSlipPng({ design: blankDesign(800, 520), data })).rejects.toMatchObject({ statusCode: 410, data: { code: 'SLIP_IMAGE_MISSING' } })
  })
})
