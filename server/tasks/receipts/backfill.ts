import { backfillReceiptSnapshots } from '#server/features/orders'
import { receiptSnapshots } from '#server/utils/receipt-snapshots'

export default defineTask({
  meta: { name: 'receipts:backfill', description: 'Store missing private receipt images' },
  async run() {
    if (!useRuntimeConfig().receiptSnapshotBackfill) return { result: { saved: 0, deferred: 0 } }
    const result = await backfillReceiptSnapshots(useDb(), { store: receiptSnapshots })
    if (result.saved || result.deferred) log(result.deferred ? 'warn' : 'info', 'Receipt image backfill', result)
    return { result }
  },
})
