<script setup lang="ts">
import type { OrderDetail } from '#shared/contracts/orders'
import ServerSlip from './ServerSlip.vue'
import TelegramCard from './TelegramCard.vue'

const props = defineProps<{ orderId: string }>()
const { t } = useI18n()
const { can } = useSession()
const order = useApiQuery(() => `orders:order:${props.orderId}`, () => apiFetch<OrderDetail>(`/shop/orders/${props.orderId}`))
const toast = useToast()
const downloading = ref(false)

/** Saves the slip's PNG (the image Telegram sends) to the device. */
async function download() {
  if (!order.data.value) return
  downloading.value = true
  try {
    const url = URL.createObjectURL(await apiBlob(`/shop/orders/${props.orderId}/slip`))
    const link = document.createElement('a')
    link.href = url
    link.download = `slip-${order.data.value.code}.png`
    link.click()
    URL.revokeObjectURL(url)
  }
  catch {
    toast.add({ title: t('orders.order.downloadFailed'), color: 'error', icon: 'i-lucide-circle-alert' })
  }
  finally {
    downloading.value = false
  }
}
</script>

<template>
  <UDashboardPanel id="saved-slip">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <BackButton
            fallback="/orders"
            :title="t('orders.order.loadingTitle')"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-4">
        <UEmpty
          v-if="order.error.value?.kind === 'not_found'"
          icon="i-lucide-search-x"
          :title="t('orders.order.notFound')"
          :actions="[{ label: t('orders.list.title'), to: '/orders' }]"
        />
        <PageLoadError
          v-else-if="order.error.value"
          :error="order.error.value"
          @retry="order.refresh()"
        />
        <USkeleton
          v-else-if="!order.data.value"
          class="aspect-[10/7] w-full"
        />
        <template v-else>
          <div class="flex items-baseline justify-between gap-3">
            <h1
              class="text-lg font-semibold text-highlighted"
              data-testid="slip-number"
            >
              {{ t('orders.order.title', { code: order.data.value.code }) }}
            </h1>
            <p class="text-sm text-muted">
              {{ formatDateTime(order.data.value.createdAt) }}
            </p>
          </div>
          <div class="rounded-sm bg-white shadow-sm ring-1 ring-default">
            <ServerSlip
              :path="`/shop/orders/${orderId}/slip`"
              :width="order.data.value.design.width"
              :height="order.data.value.design.height"
            />
          </div>
          <UButton
            icon="i-lucide-download"
            color="neutral"
            variant="outline"
            block
            :loading="downloading"
            data-testid="download-slip"
            @click="download"
          >
            {{ t('orders.order.download') }}
          </UButton>
          <UAlert
            v-if="order.data.value.status === 'cancelled'"
            color="warning"
            variant="subtle"
            :title="t('orders.correction.voided')"
          />
          <TelegramCard
            v-if="can('order:share') && order.data.value.status !== 'cancelled'"
            :order-id="orderId"
          />
        </template>
      </div>
    </template>
  </UDashboardPanel>
</template>
