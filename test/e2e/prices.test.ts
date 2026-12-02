import { afterAll, beforeAll, expect, inject, it, onTestFailed } from 'vitest'
import type { Browser } from 'playwright-core'
import type { SvgSlipField } from '#shared/contracts/svg-slip-template'
import { createCounterTemplate } from './support/templates'
import { launchBrowser, newDevice, screenshotOnFailure, signIn } from './support/browser'

// The owner's prices (D56): set from More → Prices for what the active slip can price; the platform
// sees how many are set, never the amounts.

const host = inject('e2eHost')
const accounts = inject('e2eAccounts')
let browser: Browser

const fields: SvgSlipField[] = [
  { key: 'wash_kg', label: 'Wash & fold', type: 'weight', required: false, catalogKey: 'wash_kg' },
  { key: 'shirt_count', label: 'Shirt', type: 'whole_number', required: false, catalogKey: 'shirt' },
  { key: 'express', label: 'Express', type: 'checkbox', required: false, catalogKey: 'express' },
  { key: 'total', label: 'Total', type: 'money', required: false },
]
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400">',
  ...fields.map((field, i) => `<text x="40" y="${60 + i * 60}" font-size="24">${field.label}</text><text x="400" y="${60 + i * 60}" font-size="24" data-field="${field.key}"></text>`),
  '</svg>',
].join('')

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close()
})

it('the owner prices the slip\'s items; blank is no price; the platform sees the count only', async () => {
  const admin = await newDevice(browser, { width: 1280, height: 800 })
  const owner = await newDevice(browser)
  onTestFailed(screenshotOnFailure('prices', [owner, admin]))
  await admin.goto(`${host}/sign-in`)
  await signIn(admin, accounts.admin.username, accounts.admin.password)
  await admin.waitForURL(`${host}/platform/shops`)
  await createCounterTemplate(admin, { name: 'Priced slip', fields, svg: svg.replace(/&/g, '&amp;'), shopNames: [accounts.pricesOwner.shop] })

  await owner.goto(`${host}/sign-in`)
  await signIn(owner, accounts.pricesOwner.username, accounts.pricesOwner.password)
  await owner.waitForURL(`${host}/`)
  await owner.goto(`${host}/more`)
  await owner.getByRole('link', { name: 'Prices' }).click()
  await owner.waitForURL(`${host}/prices`)
  const prices = owner.getByTestId('prices')
  await expect.poll(() => prices.getByText('3 items have no price yet').count()).toBe(1)

  // A riel price takes whole riel only: Save says so, and the fix clears it as it's typed.
  await prices.getByLabel('Wash & fold').fill('1500.5')
  await owner.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(() => prices.getByText('Whole riel only, like 1500').count()).toBe(1)
  await prices.getByLabel('Wash & fold').fill('1,500')
  await expect.poll(() => prices.getByText('Whole riel only, like 1500').count()).toBe(0)
  await prices.getByLabel('Shirt').fill('2000')
  await owner.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(() => owner.getByText('Prices saved.').count()).toBeGreaterThan(0)
  await expect.poll(() => prices.getByText('1 item has no price yet').count()).toBe(1)
  const list = await (await owner.request.get(`${host}/api/shop/prices`)).json()
  expect(list.items.map((item: { key: string, amount: number | null }) => [item.key, item.amount])).toEqual([['wash_kg', 1500], ['shirt', 2000], ['express', null]])

  // Today's first-use checklist: the phone first, then prices n of m. It blocks nothing.
  await owner.goto(`${host}/today`)
  const checklist = owner.getByTestId('setup-checklist')
  await expect.poll(() => checklist.getByRole('listitem').allTextContents()).toEqual(['Add your shop phone', 'Set prices (2 of 3)'])
  expect(await checklist.getByRole('link', { name: 'Add your shop phone' }).getAttribute('href')).toBe('/shop-profile')
  expect(await checklist.getByRole('link', { name: 'Set prices (2 of 3)' }).getAttribute('href')).toBe('/prices')

  // The platform: a count on the shop's page, and no amounts from its API.
  await admin.getByRole('link', { name: accounts.pricesOwner.shop }).click()
  await admin.waitForURL(/\/platform\/shops\/[^/]+$/)
  await expect.poll(() => admin.getByTestId('price-progress').textContent()).toBe('Prices: 2 of 3 set')
  const shopId = admin.url().split('/').at(-1)
  expect(await (await admin.request.get(`${host}/api/platform/shops/${shopId}/prices`)).json()).toEqual({ needed: 3, set: 2 })
  expect((await admin.request.get(`${host}/api/shop/prices`)).status()).toBe(403)

  // The counter: Total adds itself up, riel to the nearest 100; typing over it is the owner's.
  await owner.goto(`${host}/`)
  const total = owner.getByTestId('total-field')
  const amount = owner.getByTestId('field-amount')
  await owner.getByTestId('field-wash_kg').fill('2.5')
  await owner.getByTestId('field-shirt_count').fill('3')
  await expect.poll(() => amount.inputValue()).toBe('9800') // 3,750 + 6,000 = 9,750
  expect(await total.getByText('Calculated').count()).toBe(1)
  // Only an entered item without a price is marked: Express once ticked, never the priced counts.
  const express = owner.locator('[data-field="express"]')
  expect(await express.getByText('No price').count()).toBe(0)
  await owner.getByRole('button', { name: 'Express' }).click()
  await expect.poll(() => total.getByText('Not counted, no price: Express').count()).toBe(1)
  expect(await express.getByText('No price', { exact: true }).count()).toBe(1)
  expect(await owner.getByTestId('slip-form').getByText('No price', { exact: true }).count()).toBe(1)
  await amount.fill('9000')
  await expect.poll(() => total.getByText('Typed by you').count()).toBe(1)
  await owner.getByTestId('use-calculated').click()
  await expect.poll(() => amount.inputValue()).toBe('9800')
  expect(await total.getByText('Calculated').count()).toBe(1)

  await owner.getByTestId('preview-slip').click()
  await owner.getByTestId('save-slip').click()
  await owner.waitForURL(/\/orders\/[\da-f-]{36}$/)
  const id = owner.url().split('/').at(-1)
  const saved = await (await owner.request.get(`${host}/api/shop/orders/${id}`)).json()
  expect(saved).toMatchObject({ amount: 9800, currency: 'KHR', pricing: { source: 'calculated', calculated: 9800, unpriced: [{ key: 'express', label: 'Express' }] } })

  // A slip in dollars: blank without a rate; with the shop's rate, converted and rounded to the cent.
  await owner.goto(`${host}/`)
  await owner.getByTestId('field-wash_kg').fill('2.5')
  await owner.getByTestId('field-shirt_count').fill('3')
  await expect.poll(() => amount.inputValue()).toBe('9800')
  await owner.getByTestId('currency-USD').click()
  await expect.poll(() => amount.inputValue()).toBe('')
  await owner.getByTestId('currency-KHR').click()
  await expect.poll(() => amount.inputValue()).toBe('9800')

  await owner.goto(`${host}/shop-profile`)
  await owner.getByTestId('shop-profile').getByLabel('Phone', { exact: true }).fill('012 345 678')
  await owner.getByTestId('shop-profile').getByLabel('Exchange rate').fill('4,000')
  await owner.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(() => owner.getByText('Shop profile saved.').count()).toBeGreaterThan(0)

  // The phone is ticked; prices still wait for Express.
  await owner.goto(`${host}/today`)
  await expect.poll(() => checklist.getByRole('listitem').allTextContents()).toEqual(['Add your shop phoneDone', 'Set prices (2 of 3)'])

  await owner.goto(`${host}/`)
  await owner.getByTestId('field-wash_kg').fill('2.5')
  await owner.getByTestId('field-shirt_count').fill('3')
  await owner.getByTestId('currency-USD').click()
  await expect.poll(() => amount.inputValue()).toBe('2.44') // 9,750 ៛ at 4,000 = $2.4375
  await owner.getByTestId('preview-slip').click()
  await owner.getByTestId('save-slip').click()
  await owner.waitForURL(/\/orders\/[\da-f-]{36}$/)
  const dollars = await (await owner.request.get(`${host}/api/shop/orders/${owner.url().split('/').at(-1)}`)).json()
  expect(dollars).toMatchObject({ amount: 244, currency: 'USD', shop: { currency: 'USD', exchangeRate: 4000 }, pricing: { calculated: 244, priceCurrency: 'KHR', rate: 4000 } })
  const today = await (await owner.request.get(`${host}/api/shop/orders/today`)).json()
  expect(today.charges).toEqual(expect.arrayContaining([{ currency: 'KHR', amount: 9800 }, { currency: 'USD', amount: 244 }]))

  // The last price: the checklist goes away, and a ticked Express is counted, not marked.
  await owner.goto(`${host}/prices`)
  await prices.getByLabel('Express').fill('5000')
  await owner.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(() => owner.getByText('Prices saved.').count()).toBeGreaterThan(0)
  // Gone, not still loading: both reads it needs have answered.
  const loaded = Promise.all(['/api/shop/prices', '/api/shop/settings'].map(path => owner.waitForResponse(response => new URL(response.url()).pathname === path)))
  await owner.goto(`${host}/today`)
  await loaded
  await expect.poll(() => owner.getByText('Slips saved').count()).toBe(1)
  expect(await checklist.count()).toBe(0)
  await owner.goto(`${host}/`)
  await owner.getByRole('button', { name: 'Express' }).click()
  await expect.poll(() => amount.inputValue()).toBe('5000')
  expect(await owner.getByTestId('slip-form').getByText('No price', { exact: true }).count()).toBe(0)
})
