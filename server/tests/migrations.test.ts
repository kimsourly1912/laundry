import { drizzle } from 'drizzle-orm/libsql'
import { describe, expect, it } from 'vitest'
import { linkStatement, queueChatMessageStatement } from '#server/features/notifications'
import type { Db } from '#server/utils/batch'
import { applyMigration, createTestClient, migrationFiles } from '#server/tests/support/db'
import { addMember, createTestShop, createTestUser } from '#server/tests/support/auth'
import { createTestTemplate } from '#server/tests/support/slips'
import { newId } from '#server/utils/ids'

// A hand-edited migration keeps the business data a generated one would have lost
// (docs/server/operations.md → Migrations: a migration never deletes business data).

describe('0003_order_stages and later', () => {
  it('add their columns in place: the order and its Telegram link and message survive every migration since', async () => {
    const client = await createTestClient()
    const files = migrationFiles()
    const before = files.filter(file => file < '0003')
    for (const file of before) await applyMigration(client, file)
    const db = drizzle({ client, casing: 'snake_case' }) as unknown as Db
    // The shop's settings row as the old schema had it, too (0010 adds profile columns).
    const shop = await createTestShop(db, { settings: false })
    await client.execute({ sql: `INSERT INTO shop_settings (shop_id) VALUES (?)`, args: [shop.shopId] })
    const user = await createTestUser(db)
    await addMember(db, shop.shopId, user.userId)
    const owner = { ...shop, ...user }
    const { versionId } = await createTestTemplate(db, owner.userId)
    // Written as the old schema had it (Drizzle's insert names the new columns too).
    const orderId = newId()
    await client.execute({
      sql: `INSERT INTO orders (id, shop_id, number, date, template_version_id, "values", shop, created_by) VALUES (?, ?, 1, '2026-11-18', ?, '{}', '{"name":"Shop","phone":null,"address":null,"logoImageId":null,"currency":"KHR"}', ?)`,
      args: [orderId, owner.shopId, versionId, owner.userId],
    })
    await db.batch([
      linkStatement(db, { shopId: owner.shopId, orderId, telegramUserId: '7', chatId: '7' }, new Date()),
      queueChatMessageStatement(db, { shopId: owner.shopId, orderId, chatId: '7', kind: 'slip' }, new Date()),
    ])

    for (const file of files.filter(file => file >= '0003')) await applyMigration(client, file)

    const count = async (table: string) => Number((await client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0]!.n)
    expect([await count('orders'), await count('telegram_links'), await count('notifications'), await count('shop_settings')]).toEqual([1, 1, 1, 1])
    expect((await client.execute('SELECT phone_2, contact, note FROM shop_settings')).rows[0]).toMatchObject({ phone_2: null, contact: null, note: null })
    expect((await client.execute('SELECT stage, ready_at, due_date, customer_id, pricing FROM orders')).rows[0]).toMatchObject({ stage: 'received', ready_at: null, due_date: null, customer_id: null, pricing: null })
    // 0012 adds pricing in place, with its JSON check.
    await expect(client.execute(`UPDATE orders SET pricing = 'not json'`)).rejects.toThrow()
    await expect(client.execute(`UPDATE orders SET due_date = 'soon'`)).rejects.toThrow()
    await expect(client.execute(`UPDATE orders SET stage = 'washing'`)).rejects.toThrow()
    await expect(client.execute(`UPDATE notifications SET kind = 'ready'`)).resolves.toBeDefined()
    expect((await client.execute('PRAGMA foreign_key_check')).rows).toEqual([])
  })
})

describe('0015_dollars_only', () => {
  it('clears each shop\'s currency, rate and riel prices, keeps the rows and saved slips, and adds the platform\'s rate unset', async () => {
    const client = await createTestClient()
    const files = migrationFiles()
    for (const file of files.filter(file => file < '0015')) await applyMigration(client, file)
    const db = drizzle({ client, casing: 'snake_case' }) as unknown as Db
    const owner = { ...await createTestShop(db), ...await createTestUser(db) }
    await addMember(db, owner.shopId, owner.userId)
    const { versionId } = await createTestTemplate(db, owner.userId)
    await client.execute({ sql: `UPDATE shop_settings SET currency = 'KHR', exchange_rate = 4100 WHERE shop_id = ?`, args: [owner.shopId] })
    await client.execute({
      sql: `INSERT INTO shop_prices (shop_id, key, unit, amount, currency) VALUES (?, 'shirt', 'piece', 2000, 'KHR'), (?, 'wash_kg', 'kg', 150, 'USD')`,
      args: [owner.shopId, owner.shopId],
    })
    const shopCopy = '{"name":"Shop","phone":null,"address":null,"logoImageId":null,"currency":"KHR","exchangeRate":4100}'
    await client.execute({
      sql: `INSERT INTO orders (id, shop_id, number, code, date, template_version_id, "values", shop, amount, created_by) VALUES (?, ?, 1, 'K7M4Q', '2026-12-01', ?, '{}', ?, 13500, ?)`,
      args: [newId(), owner.shopId, versionId, shopCopy, owner.userId],
    })

    await applyMigration(client, files.find(file => file.startsWith('0015'))!)

    expect((await client.execute('SELECT currency, exchange_rate, version FROM shop_settings')).rows[0]).toMatchObject({ currency: 'USD', exchange_rate: null, version: 2 })
    expect((await client.execute('SELECT key, amount, currency, version FROM shop_prices ORDER BY key')).rows.map(row => ({ ...row }))).toEqual([
      { key: 'shirt', amount: null, currency: 'USD', version: 2 },
      { key: 'wash_kg', amount: 150, currency: 'USD', version: 1 },
    ])
    expect((await client.execute('SELECT shop, amount FROM orders')).rows[0]).toMatchObject({ shop: shopCopy, amount: 13500 })
    expect((await client.execute('SELECT id, rate, version FROM exchange_rate')).rows.map(row => ({ ...row }))).toEqual([{ id: 'platform', rate: null, version: 1 }])
    await expect(client.execute(`INSERT INTO exchange_rate (id) VALUES ('other')`)).rejects.toThrow()
    await expect(client.execute(`UPDATE exchange_rate SET rate = 50`)).rejects.toThrow()
  })
})
