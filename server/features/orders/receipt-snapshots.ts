import { renderFilledSlip } from '#server/features/templates'
import type { Db } from '#server/utils/batch'
import { orderNotFound } from './orders.errors'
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
  if (stored) return stored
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
