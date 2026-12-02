<script setup lang="ts">
import type { Page } from '#shared/contracts/common'
import type { OrderListItem, TodaySlips } from '#shared/contracts/orders'
import { rielOf } from '#shared/slip/currency'
import { ShopSetupChecklist, useShopSettings } from '~/features/shop-settings'
import OrderRows from './OrderRows.vue'

const { t } = useI18n()
const { can } = useSession()
const today = useApiQuery('orders:today', () => apiFetch<TodaySlips>('/shop/orders/today'))
const recent = useApiQuery('orders:recent', () => apiFetch<Page<OrderListItem>>('/shop/orders', { query: { pageSize: 5 } }))
const settings = useShopSettings()
/** The day's dollars in riel at the platform's rate now (D59): `≈ 51,300៛`; none without a rate. */
function rielText(charge: TodaySlips['charges'][number]): string | undefined {
  const riel = charge.currency === 'USD' ? rielOf(charge.amount, settings.data.value?.exchangeRate) : null
  return riel === null ? undefined : t('orders.total.riel', { amount: formatMoney(riel, 'KHR') })
}
</script>

<template>
  <UDashboardPanel id="today-slips">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('orders.today.title')"
      />
    </template>
    <template #body>
      <div class="space-y-4">
        <UButton
          v-if="can('order:create')"
          :label="t('common.actions.create')"
          icon="i-lucide-plus"
          to="/new"
          block
        />
        <ShopSetupChecklist v-if="can('shop:update') || can('price:write')" />
        <PageLoadError
          v-if="today.error.value"
          :error="today.error.value"
          @retry="today.refresh()"
        />
        <USkeleton
          v-else-if="!today.data.value"
          class="h-40 w-full"
        />
        <section
          v-else
          class="space-y-3"
        >
          <h2 class="text-lg font-semibold text-highlighted">
            {{ formatDate(today.data.value.date) }}
          </h2>
          <dl class="grid grid-cols-2 gap-3">
            <div class="rounded-lg bg-elevated/50 p-4 ring ring-default">
              <div class="flex items-center gap-2 text-sm text-muted">
                <UIcon
                  name="i-lucide-receipt"
                  class="size-4 text-primary"
                />
                {{ t('orders.today.slips') }}
              </div>
              <dd class="mt-2 text-2xl font-semibold tabular-nums text-highlighted">
                {{ today.data.value.count }}
              </dd>
            </div>
            <div class="rounded-lg bg-elevated/50 p-4 ring ring-default">
              <div class="flex items-center gap-2 text-sm text-muted">
                <UIcon
                  name="i-lucide-banknote"
                  class="size-4 text-primary"
                />
                {{ t('orders.today.charged') }}
              </div>
              <dd
                v-for="charge in today.data.value.charges"
                :key="charge.currency"
                class="mt-2"
              >
                <span class="block text-2xl font-semibold tabular-nums text-highlighted">{{ formatMoney(charge.amount, charge.currency) }}</span>
                <span
                  v-if="rielText(charge)"
                  class="block text-sm text-muted tabular-nums"
                  data-testid="today-riel"
                >{{ rielText(charge) }}</span>
              </dd>
              <dd
                v-if="!today.data.value.charges.length"
                class="mt-2 text-sm text-muted"
              >
                {{ t('orders.today.noCharges') }}
              </dd>
            </div>
          </dl>
        </section>

        <section
          v-if="today.data.value && recent.data.value?.items.length"
          class="space-y-3"
        >
          <h2 class="font-semibold text-highlighted">
            {{ t('orders.today.recent') }}
          </h2>
          <OrderRows :orders="recent.data.value.items" />
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
