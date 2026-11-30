import { blob } from '@nuxthub/blob'
import type { ReceiptSnapshots } from '#server/features/orders'

export const receiptSnapshots: ReceiptSnapshots = {
  async read(key) {
    const file = await blob.get(key)
    return file ? new Uint8Array(await file.arrayBuffer()) : null
  },
  async write(key, bytes) {
    await blob.put(key, new Blob([bytes], { type: 'image/png' }), { addRandomSuffix: false })
  },
}
