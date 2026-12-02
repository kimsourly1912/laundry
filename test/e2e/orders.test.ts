import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, inject, it, onTestFailed } from 'vitest'
import type { Browser, Page } from 'playwright-core'
import type { OrderDetail } from '#shared/contracts/orders'
import type { SvgSlipField, SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { createCounterTemplate, republishTemplate } from './support/templates'
import { launchBrowser, newDevice, screenshotOnFailure, signIn } from './support/browser'

const host = inject('e2eHost')
const accounts = inject('e2eAccounts')
const screenshots = process.env.E2E_SCREENSHOTS
let browser: Browser
let admin: Page
let template: SvgTemplateDetail

/** A paper slip like Linda Laundry's: Khmer and English labels (D36), counts, a service, phone and total. */
const fields: SvgSlipField[] = [
  { key: 'name', label: 'អតិថិជន / Customer', type: 'text', required: false },
  { key: 'shirt', label: 'អាវ / Shirt', type: 'whole_number', required: true },
  { key: 'pants', label: 'ខោ / Pants', type: 'whole_number', required: false },
  { key: 'weight', label: 'Weight', type: 'weight', required: false },
  { key: 'wash', label: 'Wash + iron', type: 'checkbox', required: false },
  { key: 'tel', label: 'Phone', type: 'phone', required: false },
  { key: 'total', label: 'សរុប / Total', type: 'money', required: false },
]

/** The slip's SVG, its boxes `dx` to the right (a republished layout). */
function lindaSvg(dx = 0): string {
  const row = (y: number, label: string, key: string) => `<text x="40" y="${y}" font-size="24">${label}</text><text x="${360 + dx}" y="${y}" font-size="24" data-field="${key}"></text>`
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 580">',
    '<rect x="12" y="12" width="876" height="556" fill="white" stroke="#1f2937"/>',
    '<text x="40" y="70" font-size="40" font-weight="700" data-field="shop_name"></text>',
    '<text x="610" y="60" font-size="24">No.</text><text x="760" y="60" font-size="24" data-field="slip_number"></text>',
    '<text x="610" y="110" font-size="24" data-field="slip_date"></text>',
    row(160, 'Customer', 'name'),
    row(230, 'Shirt', 'shirt'),
    row(290, 'Pants', 'pants'),
    row(350, 'Weight', 'weight'),
    row(410, 'Wash + iron', 'wash'),
    row(470, 'Phone', 'tel'),
    row(530, 'Total', 'total'),
    '</svg>',
  ].join('')
}

async function shot(page: Page, name: string) {
  if (!screenshots) return
  mkdirSync(screenshots, { recursive: true })
  await page.screenshot({ path: join(screenshots, `${name}.png`) })
}

beforeAll(async () => {
  browser = await launchBrowser()
  admin = await newDevice(browser, { width: 1280, height: 800 })
  await admin.goto(`${host}/sign-in`)
  await signIn(admin, accounts.admin.username, accounts.admin.password)
  await admin.waitForURL(`${host}/platform/shops`)
  template = await createCounterTemplate(admin, { name: 'Linda Laundry', fields, svg: lindaSvg(), shopNames: [accounts.counterOwner.shop] })
})

afterAll(async () => {
  await browser?.close()
})

it('fills the slip from home, saves once through a lost response, and reopens the exact saved slip', async () => {
  const page = await newDevice(browser)
  onTestFailed(screenshotOnFailure('saved-slip', [page]))
  await page.goto(`${host}/sign-in`)
  await signIn(page, accounts.counterOwner.username, accounts.counterOwner.password)
  await page.waitForURL(`${host}/`)
  await page.goto(`${host}/new`)
  const shirt = page.getByTestId('field-shirt')
  await shirt.waitFor()
  await shot(page, 'fill-slip')
  const preview = page.getByTestId('preview-slip')
  const save = page.getByTestId('save-slip')
  await preview.click()
  await expect.poll(() => shirt.evaluate(input => input === document.activeElement)).toBe(true)
  expect(await shirt.getAttribute('aria-invalid')).toBe('true')
  await shirt.fill('3')
  await page.getByTestId('field-name').fill('Dara')
  await page.getByTestId('field-phone').fill('012 345 678')
  await page.getByTestId('field-amount').fill('7.00')
  expect(await shirt.inputValue()).toBe('3')
  await shot(page, 'fill-slip-edit')

  const keys: string[] = []
  await page.route('**/api/shop/orders', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback()
    keys.push(route.request().headers()['idempotency-key'] ?? '')
    const response = await route.fetch()
    if (keys.length === 1) {
      expect(response.status()).toBe(201)
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
    }
    expect(response.status()).toBe(200)
    return route.fulfill({ response })
  })
  await preview.click()
  await page.getByTestId('draft-artwork').waitFor()
  expect(await page.getByTestId('telegram-qr').count()).toBe(0)
  expect(keys).toHaveLength(0)
  await page.getByTestId('edit-slip').click()
  expect(await shirt.inputValue()).toBe('3')
  await preview.click()
  await save.click()
  await page.getByTestId('save-error').waitFor()
  expect(await shirt.inputValue()).toBe('3')
  await save.click()
  await page.waitForURL(/\/orders\/[\da-f-]{36}$/)
  expect(keys).toHaveLength(2)
  expect(new Set(keys).size).toBe(1)
  const detailUrl = page.url()
  const id = detailUrl.split('/').at(-1)!
  await page.getByTestId('server-slip').waitFor()
  await page.getByTestId('telegram-qr').waitFor()
  await shot(page, 'saved-slip')
  expect(await page.getByRole('button', { name: /start work|mark ready|mark paid|picked up|print/i }).count()).toBe(0)
  const saved = await page.evaluate(async id => (await fetch(`/api/shop/orders/${id}`)).json() as Promise<OrderDetail>, id)
  expect(saved).toMatchObject({ amount: 700, currency: 'USD', values: { name: 'Dara', shirt: 3 }, templateVersionNumber: 1 })
  // The saved PNG, as bytes: a later version of the template never changes it.
  const artwork = () => page.evaluate(async id => Array.from(new Uint8Array(await (await fetch(`/api/shop/orders/${id}/slip`)).arrayBuffer())).join(','), id)
  const original = await artwork()

  await republishTemplate(admin, { id: template.id, svg: lindaSvg(40), shopName: accounts.counterOwner.shop })
  await page.goto(`${host}/new`)
  await shirt.waitFor()
  expect(await shirt.inputValue()).toBe('')
  // New slip has no tab bar: Saved slips is its own page.
  await page.goto(`${host}/orders`)
  await expect.poll(() => page.getByTestId('orders-list').getByRole('listitem').count()).toBe(1)
  const code = (await page.getByTestId('orders-list').getByRole('link').first().innerText()).trim()
  expect(code).toMatch(/^#[2-9A-HJKMNP-RT-Z]{5}$/)
  await page.getByTestId('orders-search').fill(code.toLowerCase())
  await expect.poll(() => page.getByTestId('orders-list').getByRole('listitem').count()).toBe(1)
  await page.getByTestId('orders-list').getByRole('link', { name: code }).click()
  await page.waitForURL(detailUrl)
  await page.getByTestId('telegram-qr').waitFor()
  expect(await artwork()).toBe(original)

  const other = await newDevice(browser)
  await other.goto(`${host}/sign-in`)
  await signIn(other, accounts.otherOwner.username, accounts.otherOwner.password)
  await other.waitForURL(`${host}/`)
  expect(await other.evaluate(async id => (await fetch(`/api/shop/orders/${id}/slip`)).status, id)).toBe(404)
  expect(await other.evaluate(async id => (await fetch(`/api/shop/orders/${id}/telegram`, { method: 'POST' })).status, id)).toBe(404)
})
