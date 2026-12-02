<script setup lang="ts">
import type { TodaySlips } from '#shared/contracts/orders'
import { ShopSetupChecklist } from '~/features/shop-settings'

const { t } = useI18n()
const { can } = useSession()
const today = useApiQuery('orders:today', () => apiFetch<TodaySlips>('/shop/orders/today'))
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
          to="/"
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
          <p class="text-sm text-muted">
            {{ formatDate(today.data.value.date) }}
          </p>
          <dl class="grid grid-cols-2 gap-3">
            <div class="rounded-lg border border-default p-4">
              <dt class="text-sm text-muted">
                {{ t('orders.today.slips') }}
              </dt>
              <dd class="mt-1 text-xl font-semibold tabular-nums">
                {{ today.data.value.count }}
              </dd>
            </div>
            <div class="rounded-lg border border-default p-4">
              <dt class="text-sm text-muted">
                {{ t('orders.today.charged') }}
              </dt>
              <dd
                v-for="charge in today.data.value.charges"
                :key="charge.currency"
                class="mt-1 text-xl font-semibold tabular-nums"
              >
                {{ formatMoney(charge.amount, charge.currency) }}
              </dd>
              <dd
                v-if="!today.data.value.charges.length"
                class="mt-1 text-sm text-muted"
              >
                {{ t('orders.today.noCharges') }}
              </dd>
            </div>
          </dl>
          <UButton
            :label="t('orders.list.title')"
            icon="i-lucide-arrow-right"
            trailing
            to="/orders"
            color="neutral"
            variant="outline"
          />
        </section>
      </div>
    </template>
  </UDashboardPanel>
</template>
