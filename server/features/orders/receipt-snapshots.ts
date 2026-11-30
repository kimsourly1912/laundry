import { renderFilledSlip } from '#server/features/templates'
import type { Db } from '#server/utils/batch'
import { orderNotFound } from './orders.errors'
import { dueReceiptSnapshots, updateReceiptSnapshotStatement } from './orders.repository'
import { orderSlip } from './orders.service'

export interface ReceiptSnapshots {
  read: (key: string) => Promise<Uint8Array<ArrayBuffer> | null>
  write: (key: string, bytes: Uint8Array<ArrayBuffer>) => Promise<void>
}

export function readReceiptSnapshot(store: ReceiptSnapshots, options: { shopId: string, orderId: string }) {
  return store.read(receiptKey(options))
}

function receiptKey({ shopId, orderId }: { shopId: string, orderId: string }) {
  return 'receipts/' + shopId + '/' + orderId + '.png'
}

/** A retry uses the private image already stored under the same shop and slip. */
export async function savedReceiptPng(db: Db, options: { store: ReceiptSnapshots, shopId: string, orderId: string, slip?: Awaited<ReturnType<typeof orderSlip>> }) {
  const { store, shopId, orderId } = options
  const slip = options.slip ?? await orderSlip(db, { shopId, orderId })
  if (!slip) throw orderNotFound()
  const key = receiptKey({ shopId, orderId })
  const stored = await store.read(key)
  const png = stored ?? await writeSnapshot(db, { store, key, slip })
  if (!slip.receiptSnapshotAt) {
    await db.batch([updateReceiptSnapshotStatement(db, {
      shopId,
      orderId,
      snapshotAt: new Date(),
      retryAt: null,
    })])
  }
  return png
}

async function writeSnapshot(db: Db, options: { store: ReceiptSnapshots, key: string, slip: NonNullable<Awaited<ReturnType<typeof orderSlip>>> }) {
  const { store, key, slip } = options
  const png = await renderFilledSlip(db, slip)
  try {
    await store.write(key, png)
    return png
  }
  catch (error) {
    const winner = await store.read(key)
    if (winner) return winner
    throw error
  }
}

const SNAPSHOTS_PER_RUN = 3
const RETRY_DELAY_MS = 60 * 60 * 1000

/** A slow or unavailable object is deferred so other shops and receipts can progress. */
export async function backfillReceiptSnapshots(db: Db, options: { store: ReceiptSnapshots, now?: Date }) {
  const { store, now = new Date() } = options
  const due = await dueReceiptSnapshots(db, { now, limit: SNAPSHOTS_PER_RUN })
  let saved = 0
  let deferred = 0
  for (const receipt of due) {
    try {
      await savedReceiptPng(db, { ...receipt, store })
      saved++
    }
    catch {
      await db.batch([updateReceiptSnapshotStatement(db, {
        ...receipt,
        snapshotAt: null,
        retryAt: new Date(now.getTime() + RETRY_DELAY_MS),
      })])
      deferred++
    }
  }
  return { saved, deferred }
}
