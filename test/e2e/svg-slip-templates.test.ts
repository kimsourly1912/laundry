import { afterAll, beforeAll, expect, inject, it, onTestFailed } from 'vitest'
import type { Browser } from 'playwright-core'
import type { OrderDetail } from '#shared/contracts/orders'
import type { PlatformShop } from '#shared/contracts/platform-shops'
import type { Page } from '#shared/contracts/common'
import type { SvgTemplateDetail } from '#shared/contracts/svg-slip-template'
import { launchBrowser, newDevice, signIn } from './support/browser'
import { boundAppValues } from './support/templates'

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
  // The Shops page has its own "Create" link: wait for Templates before clicking.
  await admin.waitForURL(host + '/platform/slip-template')
  await admin.getByRole('link', { name: 'Create', exact: true }).first().click()
  await admin.getByLabel('Template name', { exact: true }).fill('City Laundry SVG fixture')
  // One Add field sheet (D51); Required is the row's switch.
  await admin.getByRole('button', { name: 'Add field' }).first().click()
  await admin.getByTestId('svg-field-label').fill('Customer name')
  await admin.getByRole('button', { name: 'Add field' }).last().click()
  await admin.getByTestId('svg-field-required-0').click()
  await expect.poll(() => admin.getByTestId('svg-field-required-0').getAttribute('aria-checked')).toBe('true')
  // This slip prints only its number (D57): a new template starts with name, number and date ticked.
  const appValues = admin.getByTestId('app-values')
  await appValues.getByRole('checkbox', { name: 'Shop name', exact: true }).click()
  await appValues.getByRole('checkbox', { name: 'Date', exact: true }).click()
  await expect.poll(() => appValues.getByRole('checkbox', { name: 'Slip number', exact: true }).getAttribute('aria-checked')).toBe('true')
  // Nothing to publish yet: the reason is said, and it opens the tab that fixes it.
  const publish = admin.getByRole('button', { name: 'Publish v1', exact: true })
  expect(await publish.isDisabled()).toBe(true)
  await admin.getByTestId('publish-blocked').click()
  await admin.waitForURL(/[?&]view=design$/)
  await admin.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await admin.getByRole('button', { name: 'Copy AI prompt', exact: true }).click()
  const copied = admin.getByLabel('Copy this prompt', { exact: true })
  const generationPrompt = await copied.inputValue()
  expect(generationPrompt).toContain('Without a reference, choose a clean portrait receipt')
  expect(generationPrompt).toContain('"key": "customer_name"')
  expect(generationPrompt).toContain('"type": "text"')
  expect(generationPrompt).toContain('"required": true')
  // The prompt asks for the ticked app values only.
  expect(generationPrompt).toContain('slip_number (')
  expect(generationPrompt).not.toContain('shop_name')
  expect(generationPrompt).not.toContain('slip_date')
  const paste = admin.getByTestId('svg-code')
  const invalidSource = source.replace('data-field="customer_name"', 'data-field="unknown"')
  await paste.fill(invalidSource)
  // The problem in plain words, with the request to send the AI one tap away.
  const problems = admin.getByTestId('svg-problems')
  await problems.getByText('The SVG prints a field this template doesn’t have: unknown').waitFor()
  expect(await publish.isDisabled()).toBe(true)
  await problems.getByRole('button', { name: 'Ask AI to remove it' }).click()
  const instructions = admin.getByLabel('What should AI change?', { exact: true })
  expect(await instructions.inputValue()).toBe('Remove data-field="unknown": it isn’t in the field list.')
  await instructions.fill('Keep the customer name in the upper section.')
  await admin.getByRole('button', { name: 'Copy revision prompt', exact: true }).click()
  const revisionPrompt = await copied.inputValue()
  expect(revisionPrompt).toContain('Preserve the parts of the layout that already work.')
  expect(revisionPrompt).toContain('Keep the customer name in the upper section.')
  expect(revisionPrompt).toContain('Remove or correct the unknown field key unknown.')
  expect(revisionPrompt).toContain(invalidSource)
  expect(revisionPrompt).not.toContain('Without a reference')
  await paste.fill(source)
  // The Design preview fills every field with sample values.
  const designPreview = admin.getByTestId('svg-design-preview')
  await expect.poll(() => designPreview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(800)
  expect(await publish.isDisabled()).toBe(false)

  // Save keeps a draft: the status says so, Save leaves, Publish stays.
  await admin.getByRole('button', { name: 'Save', exact: true }).click()
  await admin.waitForURL(/\/platform\/slip-template\/[\da-f-]{36}\?view=design$/)
  await expect.poll(() => admin.getByTestId('template-status').textContent()).toContain('Draft')
  expect(await admin.getByRole('button', { name: 'Save', exact: true }).count()).toBe(0)

  await admin.getByRole('tab', { name: 'Try it' }).click()
  await admin.waitForURL(/[?&]view=try$/)
  await expect.poll(() => admin.locator('[data-field]').evaluateAll(elements => elements.map(element => element.getAttribute('data-field')))).toEqual(['customer_name'])
  // Check like Save asks for the required field, as the owner's Save would.
  await admin.getByTestId('try-check').click()
  await admin.getByText('Fields to fix: 1').waitFor()
  await admin.getByTestId('field-customer_name').fill('សុភា')
  await admin.getByText('The owner can save this slip.').waitFor()
  const preview = admin.getByTestId('svg-paper-preview')
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(800)
  await publish.click()
  await admin.getByRole('dialog').getByText('Activate it on a shop\'s page to start using it.', { exact: false }).waitFor()
  await admin.getByTestId('confirm-publish').click()
  await expect.poll(() => admin.getByTestId('template-status').textContent()).toContain('Published v1')
  // Up to date: no Save, no Publish.
  await admin.getByTestId('template-up-to-date').waitFor()
  await admin.getByRole('dialog').waitFor({ state: 'detached' })
  expect(await admin.getByRole('button', { name: /^(Save|Publish v\d)$/ }).count()).toBe(0)

  // An edit to the paper offers Publish v2; saving it marks the template as changed.
  await admin.getByRole('tab', { name: 'Design' }).click()
  await paste.fill(source.replace('y="100"', 'y="104"'))
  await admin.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => admin.getByTestId('template-status').textContent()).toContain('v1 · Unpublished changes')
  await admin.getByRole('button', { name: 'Publish v2', exact: true }).waitFor()

  const templateId = new URL(admin.url()).pathname.split('/').at(-1)!
  const shops = await admin.evaluate(async () => (await fetch('/api/platform/shops?pageSize=100')).json() as Promise<Page<PlatformShop>>)
  const shop = shops.items.find(item => item.name === accounts.pilotOwner.shop)!
  const template = await admin.evaluate(async id => (await fetch('/api/platform/slip-templates/' + id)).json() as Promise<SvgTemplateDetail>, templateId)
  await admin.goto(host + '/platform/shops/' + shop.id)
  // The shop's paper slip sheet (D52): template, then version, then Activate.
  await admin.getByTestId('change-slip-template').click()
  await admin.getByTestId('shop-template-select').click()
  await admin.getByRole('option', { name: template.name }).click()
  await admin.getByTestId('shop-version-1').click()
  await admin.getByTestId('shop-activate').click()
  await expect.poll(() => admin.getByTestId('active-slip-template').textContent()).toContain(template.name)

  const owner = await newDevice(browser)
  await owner.goto(host + '/sign-in')
  await signIn(owner, accounts.pilotOwner.username, accounts.pilotOwner.password)
  await owner.waitForURL(host + '/')
  await owner.goto(host + '/new')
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

  // Publishing v2 leaves the shop on v1 (D52): the dialog names it, Versions shows it, Move moves it.
  await admin.goto(host + '/platform/slip-template/' + templateId)
  await admin.getByRole('button', { name: 'Publish v2', exact: true }).click()
  await admin.getByRole('dialog').getByText(accounts.pilotOwner.shop).waitFor()
  await admin.getByTestId('confirm-publish').click()
  await expect.poll(() => admin.getByTestId('template-status').textContent()).toContain('Published v2')
  await admin.getByRole('tab', { name: 'Versions' }).click()
  await admin.getByTestId('svg-version-1').getByText(accounts.pilotOwner.shop).waitFor()
  await admin.getByTestId('svg-version-move-1').click()
  await admin.getByTestId('confirm-move').click()
  await admin.getByTestId('svg-version-2').getByText(accounts.pilotOwner.shop).waitFor()

  // Rollback from the shop's page; the card then offers the newer v2 again.
  await admin.goto(host + '/platform/shops/' + shop.id)
  await expect.poll(() => admin.getByTestId('active-slip-template').textContent()).toContain('Version 2')
  await admin.getByTestId('change-slip-template').click()
  await admin.getByTestId('shop-version-1').click()
  await admin.getByText('goes back to v1', { exact: false }).waitFor()
  await admin.getByTestId('shop-activate').click()
  await expect.poll(() => admin.getByTestId('active-slip-template').textContent()).toContain('Version 1')
  await admin.getByTestId('newer-slip-template').waitFor()

  // The Shops list says the same.
  await admin.goto(host + '/platform/shops')
  await expect.poll(() => admin.getByTestId('shop-slip-' + shop.id).textContent()).toContain('v2 available')
})

it('saves a large Khmer SVG: the save takes the SVG\'s own limit, not the 64 KB JSON cap', async () => {
  const admin = await newDevice(browser)
  await admin.goto(host + '/sign-in')
  await signIn(admin, accounts.admin.username, accounts.admin.password)
  await admin.waitForURL(host + '/platform/shops')
  // About 200 KB of SVG (Khmer lines): three times the JSON cap, under the SVG limit (256 KB).
  const lines = Array.from({ length: 340 }, (_, i) => `<text x="48" y="${300 + i}">${'ក'.repeat(180)}</text>`).join('')
  const svg = source.replace('</svg>', `${lines}</svg>`)
  const status = await admin.evaluate(async (body) => {
    const response = await fetch('/api/platform/slip-templates', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    return response.status
  }, { name: 'Large Khmer fixture', fields: [{ key: 'customer_name', label: 'អតិថិជន', type: 'text', required: false }], appValues: boundAppValues(svg), svg })
  expect(status).toBe(201)
})
