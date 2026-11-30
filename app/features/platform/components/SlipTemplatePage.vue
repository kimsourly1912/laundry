<script setup lang="ts">
import type { Page } from '#shared/contracts/common'
import type { PlatformShop } from '#shared/contracts/platform-shops'
import ShopTemplatesCard from './ShopTemplatesCard.vue'

const { t } = useI18n()
const { can } = useSession()
const { filters, page, pageSize, query } = usePaginatedQuery({ search: '' })
const search = ref(filters.search)
const chosen = ref<PlatformShop>()
let typing: ReturnType<typeof setTimeout> | undefined
watch(search, (text) => {
  clearTimeout(typing)
  typing = setTimeout(() => {
    filters.search = text.trim()
  }, 250)
})
watch(() => filters.search, (value) => {
  if (value !== search.value.trim()) search.value = value
})
onBeforeUnmount(() => clearTimeout(typing))

const shops = useApiQuery('platform:slip-template-shops', () => apiFetch<Page<PlatformShop>>('/platform/shops', { query: { ...query.value, status: 'active' } }), { watch: [query] })
</script>

<template>
  <UDashboardPanel id="platform-slip-template">
    <template #header>
      <UDashboardNavbar :title="t('platform.nav.slipTemplate')" />
    </template>
    <template #body>
      <div class="grid gap-6 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2fr)]">
        <section class="space-y-3">
          <h2 class="text-base font-semibold text-highlighted">
            {{ t('platform.slipTemplate.chooseShop') }}
          </h2>
          <UInput
            v-model="search"
            type="search"
            icon="i-lucide-search"
            :aria-label="t('platform.shops.search')"
            :placeholder="t('platform.shops.search')"
            :maxlength="100"
            class="w-full"
          />
          <PageLoadError
            v-if="shops.error.value"
            :error="shops.error.value"
            @retry="shops.refresh()"
          />
          <USkeleton
            v-else-if="shops.loading.value"
            class="h-24 w-full"
          />
          <UEmpty
            v-else-if="!shops.data.value?.items.length"
            icon="i-lucide-store"
            :title="t('platform.slipTemplate.noShops')"
          />
          <template v-else>
            <ul class="divide-y divide-default">
              <li
                v-for="shop in shops.data.value.items"
                :key="shop.id"
              >
                <UButton
                  :label="shop.name"
                  :aria-pressed="chosen?.id === shop.id"
                  :variant="chosen?.id === shop.id ? 'soft' : 'ghost'"
                  color="neutral"
                  class="w-full justify-start px-3 py-2"
                  @click="chosen = shop"
                />
              </li>
            </ul>
            <UPagination
              v-if="shops.data.value.total > pageSize"
              v-model:page="page"
              :total="shops.data.value.total"
              :items-per-page="pageSize"
            />
          </template>
        </section>
        <section
          v-if="chosen && can('template:read')"
          class="min-w-0 space-y-3"
        >
          <h2 class="text-base font-semibold text-highlighted">
            {{ chosen.name }}
          </h2>
          <ShopTemplatesCard
            :key="chosen.id"
            :shop-id="chosen.id"
          />
        </section>
        <UEmpty
          v-else
          icon="i-lucide-receipt-text"
          :title="t('platform.slipTemplate.emptyTitle')"
          :description="t('platform.slipTemplate.emptyDescription')"
        />
      </div>
    </template>
  </UDashboardPanel>
</template>
