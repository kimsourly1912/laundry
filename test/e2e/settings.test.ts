import { afterAll, beforeAll, describe, expect, inject, it, onTestFailed } from 'vitest'
import type { Browser } from 'playwright-core'
import { launchBrowser, newDevice, screenshotOnFailure, signIn } from './support/browser'

// The shop's profile (what its slips print, D56): the platform fills it during setup, the owner keeps
// it afterwards (docs/standards/forms.md → Unsaved changes). The platform admin can't read or change
// a shop's data through the shop's API (spec §5).

const host = inject('e2eHost')
const accounts = inject('e2eAccounts')
let browser: Browser

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close()
})

describe('shop profile', () => {
  it('the platform fills it: unsaved changes ask before leaving, a save moves the baseline; the owner keeps it', async () => {
    const admin = await newDevice(browser, { width: 1280, height: 800 })
    onTestFailed(screenshotOnFailure('shop-details', [admin]))
    await admin.goto(`${host}/sign-in`)
    await signIn(admin, accounts.admin.username, accounts.admin.password)
    await admin.waitForURL(`${host}/platform/shops`)
    await admin.getByRole('link', { name: accounts.settingsOwner.shop }).click()
    await admin.waitForURL(/\/platform\/shops\/[^/]+$/)
    const shopUrl = admin.url()
    const details = admin.getByTestId('shop-details')

    // The phone keeps digits only: spaces typed are dropped.
    await details.getByLabel('Phone', { exact: true }).fill('012 345 678')
    const asked: string[] = []
    admin.once('dialog', (dialog) => {
      asked.push(dialog.message())
      void dialog.dismiss()
    })
    await admin.getByRole('button', { name: `Back: ${accounts.settingsOwner.shop}`, exact: true }).click()
    await expect.poll(() => asked).toEqual(['Leave without saving? Your changes will be lost.'])
    // Back goes through history: the router restores the URL once the leave is refused.
    await expect.poll(() => admin.url()).toBe(shopUrl)
    expect(await details.getByLabel('Phone', { exact: true }).inputValue()).toBe('012345678')

    // Money is the platform's (D59): Shop details has no currency or rate.
    expect(await details.getByRole('combobox', { name: 'Currency' }).count()).toBe(0)
    expect(await details.getByLabel('Exchange rate').count()).toBe(0)
    await details.getByRole('button', { name: 'Save changes' }).click()
    await expect.poll(() => admin.getByText('Shop details saved.').count()).toBeGreaterThan(0)

    // Saved: leaving asks nothing.
    admin.once('dialog', dialog => asked.push(dialog.message()))
    await admin.getByRole('button', { name: `Back: ${accounts.settingsOwner.shop}`, exact: true }).click()
    await admin.waitForURL(`${host}/platform/shops`)
    expect(asked).toHaveLength(1)

    // The owner reads what the platform filled, and keeps it from More → Shop profile.
    const owner = await newDevice(browser)
    await owner.goto(`${host}/sign-in`)
    await signIn(owner, accounts.settingsOwner.username, accounts.settingsOwner.password)
    await owner.waitForURL(`${host}/`)
    await owner.goto(`${host}/more`)
    await owner.getByRole('link', { name: 'Shop profile' }).click()
    await owner.waitForURL(`${host}/shop-profile`)
    const profile = owner.getByTestId('shop-profile')
    expect(await profile.getByLabel('Phone', { exact: true }).inputValue()).toBe('012345678')
    const save = owner.getByRole('button', { name: 'Save changes' })
    expect(await save.isDisabled()).toBe(true)
    await profile.getByLabel('Note at the bottom of the slip').fill('We keep clothes for 30 days.')
    await save.click()
    await expect.poll(() => owner.getByText('Shop profile saved.').count()).toBeGreaterThan(0)
    const read = await owner.request.get(`${host}/api/shop/settings`)
    expect(await read.json()).toMatchObject({ phone: '012345678', note: 'We keep clothes for 30 days.', version: 3 })

    // A save on the version before is stale: nothing changes.
    const stale = await owner.request.patch(`${host}/api/shop/settings`, { data: { version: 2, name: 'Mine now', phone: '', phone2: '', address: '', contact: '', note: '' }, headers: { origin: host } })
    expect(stale.status()).toBe(409)
    expect((await stale.json()).code).toBe('VERSION_CONFLICT')
  })

  it('the platform admin gets 403 from a shop\'s API, over HTTP (spec §5)', async () => {
    const page = await newDevice(browser, { width: 1280, height: 800 })
    await page.goto(`${host}/sign-in`)
    await signIn(page, accounts.admin.username, accounts.admin.password)
    await page.waitForURL(`${host}/platform/shops`)
    const response = await page.request.get(`${host}/api/shop/settings`)
    expect(response.status()).toBe(403)
    expect((await response.json()).code).toBe('NO_SHOP')
    const write = await page.request.patch(`${host}/api/shop/settings`, { data: { version: 1, name: 'X', phone: '', phone2: '', address: '', contact: '', note: '' }, headers: { origin: host } })
    expect(write.status()).toBe(403)
    // Nor do the shop's pages open for the platform.
    await page.goto(`${host}/more`)
    await page.waitForURL(`${host}/platform/shops`)
  })
})
