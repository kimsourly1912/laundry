import type { Page } from 'playwright-core'
import type { ActiveSvgTemplate, SvgSlipField, SvgTemplateDetail } from '#shared/contracts/svg-slip-template'

/**
 * Slip templates through the platform's API (plan §2): an SVG template is created, published and
 * activated for each named shop. The page must be signed in as the platform.
 */

interface CounterTemplateOptions {
  name: string
  fields: SvgSlipField[]
  svg: string
  shopNames: string[]
}

/** Publishes the template and activates its first version for each shop (plan §3 step 1). */
export function createCounterTemplate(page: Page, options: CounterTemplateOptions): Promise<SvgTemplateDetail> {
  return page.evaluate(async ({ name, fields, svg, shopNames }) => {
    async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
      const init: RequestInit = body === undefined ? { method } : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      const response = await fetch(path, init)
      if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
      return response.json() as Promise<T>
    }
    const created = await call<SvgTemplateDetail>('/api/platform/slip-templates', 'POST', { name, fields, svg })
    const published = await call<SvgTemplateDetail>(`/api/platform/slip-templates/${created.id}/publish`, 'POST', { version: created.version })
    const shops = await call<{ items: { id: string, name: string }[] }>('/api/platform/shops?pageSize=100')
    for (const shopName of shopNames) {
      const shop = shops.items.find(item => item.name === shopName)
      if (!shop) throw new Error(`No shop ${shopName}`)
      const { active } = await call<{ active: ActiveSvgTemplate | null }>(`/api/platform/shops/${shop.id}/slip-template`)
      await call(`/api/platform/shops/${shop.id}/slip-template`, 'PUT', { versionId: published.published!.id, activeVersionId: active?.id ?? null })
    }
    return published
  }, options)
}

/**
 * Publishes the template again with a new SVG and moves the shop to it (D52: publishing alone
 * never moves a shop). Slips saved before keep their version.
 */
export function republishTemplate(page: Page, options: { id: string, svg: string, shopName: string }): Promise<SvgTemplateDetail> {
  return page.evaluate(async ({ id, svg, shopName }) => {
    async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
      const init: RequestInit = body === undefined ? { method } : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      const response = await fetch(path, init)
      if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
      return response.json() as Promise<T>
    }
    const current = await call<SvgTemplateDetail>(`/api/platform/slip-templates/${id}`)
    const saved = await call<SvgTemplateDetail>(`/api/platform/slip-templates/${id}`, 'PATCH', { name: current.name, fields: current.fields, svg, version: current.version })
    const published = await call<SvgTemplateDetail>(`/api/platform/slip-templates/${id}/publish`, 'POST', { version: saved.version })
    const shops = await call<{ items: { id: string, name: string }[] }>('/api/platform/shops?pageSize=100')
    const shop = shops.items.find(item => item.name === shopName)
    if (!shop) throw new Error(`No shop ${shopName}`)
    const { active } = await call<{ active: ActiveSvgTemplate | null }>(`/api/platform/shops/${shop.id}/slip-template`)
    await call(`/api/platform/shops/${shop.id}/slip-template`, 'PUT', { versionId: published.published!.id, activeVersionId: active?.id ?? null })
    return published
  }, options)
}
