import { afterAll, beforeAll, expect, inject, it, onTestFailed } from 'vitest'
import type { Browser } from 'playwright-core'
import type { OrderDetail } from '#shared/contracts/orders'
import type { PlatformShop } from '#shared/contracts/platform-shops'
import type { Page } from '#shared/contracts/common'
import type { SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { launchBrowser, newDevice, signIn } from './support/browser'

const host = inject('e2eHost')
const accounts = inject('e2eAccounts')
let browser: Browser

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close()
})

const source = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">',
  '<rect x="16" y="16" width="768" height="528" stroke="#000" fill="white"/>',
  '<text x="48" y="100" font-weight="700">បោកអ៊ុត · City Laundry</text>',
  '<text x="48" y="175">Customer</text><text x="280" y="175" data-field="customer_name"></text>',
  '<text x="48" y="245">Slip No.</text><text x="280" y="245" data-field="slip_number"></text>',
  '</svg>',
].join('')

it('creates a standalone template, corrects the SVG, activates it, and saves a phone preview as a private PNG', async () => {
  const admin = await newDevice(browser, { width: 1440, height: 900 })
  const errors: string[] = []
  admin.on('pageerror', error => errors.push(error.message))
  onTestFailed(async () => {
    console.log('Admin template editor errors', errors)
    console.log('Admin template editor display', await admin.locator('body').innerText())
  })
  await admin.goto(host + '/sign-in')
  await signIn(admin, accounts.admin.username, accounts.admin.password)
  await admin.waitForURL(host + '/platform/shops')
  await admin.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Templates' }).click()
  await admin.getByRole('link', { name: 'Create slip template' }).first().click()
  await admin.getByLabel('Template name', { exact: true }).fill('City Laundry SVG fixture')
  await admin.getByRole('button', { name: 'Add custom field' }).click()
  await admin.getByTestId('svg-field-label-0').fill('Customer name')
  await admin.getByRole('button', { name: 'Design and preview' }).last().click()
  await admin.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await admin.getByRole('button', { name: 'Copy AI prompt', exact: true }).click()
  const copied = admin.getByLabel('Copy this prompt', { exact: true })
  const generationPrompt = await copied.inputValue()
  expect(generationPrompt).toContain('Without a reference, choose a clean portrait receipt')
  expect(generationPrompt).toContain('"key": "customer_name"')
  expect(generationPrompt).toContain('"type": "text"')
  const paste = admin.getByLabel('Paste SVG code')
  const invalidSource = source.replace('data-field="customer_name"', 'data-field="unknown"')
  await paste.fill(invalidSource)
  await admin.getByText('Remove or correct the unknown field key unknown.').waitFor()
  const publish = admin.getByRole('button', { name: 'Publish template', exact: true })
  expect(await publish.isDisabled()).toBe(true)
  await admin.getByLabel('What should AI change?', { exact: true }).fill('Keep the customer name in the upper section.')
  await admin.getByRole('button', { name: 'Copy revision prompt', exact: true }).click()
  const revisionPrompt = await copied.inputValue()
  expect(revisionPrompt).toContain('Preserve the parts of the layout that already work.')
  expect(revisionPrompt).toContain('Keep the customer name in the upper section.')
  expect(revisionPrompt).toContain('Remove or correct the unknown field key unknown.')
  expect(revisionPrompt).toContain(invalidSource)
  expect(revisionPrompt).not.toContain('Without a reference')
  await paste.fill(source)
  // One view at a time (D50): the paper preview and the owner form are the Preview tab.
  expect(await admin.getByTestId('svg-paper-preview').count()).toBe(0)
  await admin.getByRole('tab', { name: 'Preview' }).click()
  await admin.waitForURL(/[?&]view=preview$/)
  await expect.poll(() => admin.locator('[data-field]').evaluateAll(elements => elements.map(element => element.getAttribute('data-field')))).toEqual(['customer_name'])
  await admin.getByTestId('field-customer_name').fill('សុភា')
  const preview = admin.getByTestId('svg-paper-preview')
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(800)
  await publish.click()
  await admin.waitForURL(/\/platform\/slip-template\/[\da-f-]{36}\?view=preview$/)
  await admin.getByText('Published v1', { exact: true }).waitFor()

  const templateId = new URL(admin.url()).pathname.split('/').at(-1)!
  const shops = await admin.evaluate(async () => (await fetch('/api/platform/shops?pageSize=100')).json() as Promise<Page<PlatformShop>>)
  const shop = shops.items.find(item => item.name === accounts.pilotOwner.shop)!
  const template = await admin.evaluate(async id => (await fetch('/api/platform/slip-templates/' + id)).json() as Promise<SvgTemplateDetail>, templateId)
  await admin.goto(host + '/platform/shops/' + shop.id)
  await admin.getByTestId('published-slip-template').click()
  await admin.getByRole('option', { name: template.name + ' · v1' }).click()
  await admin.getByRole('button', { name: 'Activate template' }).click()
  await expect.poll(() => admin.getByTestId('active-slip-template').textContent()).toContain(template.name)

  const owner = await newDevice(browser)
  await owner.goto(host + '/sign-in')
  await signIn(owner, accounts.pilotOwner.username, accounts.pilotOwner.password)
  await owner.waitForURL(host + '/')
  const calls: string[] = []
  owner.on('request', (request) => {
    if (request.url().includes('/api/shop/') && request.method() === 'POST') calls.push(request.url())
  })
  await owner.getByTestId('field-customer_name').fill('សុភា')
  await owner.getByTestId('preview-slip').click()
  await owner.getByTestId('unsaved-slip-preview').waitFor()
  expect(calls).toEqual([])
  expect(await owner.getByTestId('telegram-qr').count()).toBe(0)

  await owner.getByTestId('save-slip').click()
  await owner.waitForURL(/\/orders\/[\da-f-]{36}$/)
  await owner.getByTestId('telegram-qr').waitFor()
  await owner.getByTestId('server-slip').waitFor()
  const result = await owner.evaluate(async () => {
    const receipt = await fetch('/api/shop' + location.pathname + '/slip')
    const detail = await (await fetch('/api/shop' + location.pathname)).json() as OrderDetail
    return { type: receipt.headers.get('content-type'), signature: [...new Uint8Array((await receipt.arrayBuffer()).slice(0, 4))], values: detail.values, version: detail.templateVersionNumber }
  })
  expect(result).toEqual({ type: 'image/png', signature: [137, 80, 78, 71], values: { customer_name: 'សុភា' }, version: 1 })
})
