<script setup lang="ts">
/** The platform's shops (spec §4): status tabs, search, pages, all in the URL (page-patterns → Resource index). */
import type { Page } from '#shared/contracts/common'
import type { PlatformShop } from '#shared/contracts/platform-shops'
import type { ShopSlipStatus } from '#shared/contracts/svg-slip-template'

const { t } = useI18n()
const { can } = useSession()
const { filters, page, pageSize, query } = usePaginatedQuery({ status: '', search: '' })

const shops = useApiQuery('platform:shops', () => apiFetch<Page<PlatformShop>>('/platform/shops', { query: query.value }), { watch: [query] })
// Each listed shop's paper slip (D52): none yet, a newer version to activate, or up to date.
const shopIds = computed(() => (shops.data.value?.items ?? []).map(shop => shop.id).join(','))
const slips = useApiQuery(
  () => 'platform:shop-slips:' + shopIds.value,
  () => shopIds.value && can('template:read') ? apiFetch<{ items: ShopSlipStatus[] }>('/platform/slip-templates/shop-status', { query: { shopIds: shopIds.value } }) : Promise.resolve(null),
)
const slipOf = computed(() => new Map((slips.data.value?.items ?? []).map(item => [item.shopId, item])))

const tabs = computed(() => [
  { label: t('platform.shops.tabs.all'), value: '' },
  { label: t('platform.shops.tabs.active'), value: 'active' },
  { label: t('platform.shops.tabs.suspended'), value: 'suspended' },
])
const filtered = computed(() => Boolean(filters.search || filters.status))
function clearFilters() {
  filters.search = ''
  filters.status = ''
}
</script>

<template>
  <UDashboardPanel id="platform-shops">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('platform.shops.title')"
      >
        <template #right>
          <UButton
            v-if="can('shop:create')"
            :label="t('common.actions.create')"
            icon="i-lucide-plus"
            to="/platform/shops/new"
          />
        </template>
      </UDashboardNavbar>
      <UDashboardToolbar>
        <SearchInput
          v-model="filters.search"
          :placeholder="t('platform.shops.search')"
          class="w-full"
        />
      </UDashboardToolbar>
    </template>

    <template #body>
      <UTabs
        v-model="filters.status"
        :items="tabs"
        :content="false"
        variant="link"
        class="w-full"
      />

      <PageLoadError
        v-if="shops.error.value && !shops.data.value"
        :error="shops.error.value"
        @retry="shops.refresh()"
      />
      <div
        v-else-if="shops.loading.value"
        class="space-y-2"
      >
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-16 w-full"
        />
      </div>
      <UEmpty
        v-else-if="!shops.data.value?.items.length"
        icon="i-lucide-store"
        :title="filtered ? t('platform.shops.noMatch') : t('platform.shops.empty')"
        :description="filtered ? undefined : t('platform.shops.emptyDescription')"
        :actions="filtered
          ? [{ label: t('common.actions.clearFilters'), color: 'neutral', variant: 'outline', onClick: clearFilters }]
          : can('shop:create') ? [{ label: t('common.actions.create'), icon: 'i-lucide-plus', to: '/platform/shops/new' }] : []"
      />
      <template v-else>
        <ul
          class="divide-y divide-default rounded-md border border-default"
          :class="{ 'opacity-60': shops.refreshing.value }"
        >
          <li
            v-for="shop in shops.data.value.items"
            :key="shop.id"
          >
            <NuxtLink
              :to="`/platform/shops/${shop.id}`"
              class="flex items-start justify-between gap-3 px-4 py-3 hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <div class="min-w-0 space-y-0.5">
                <p class="font-medium break-words">
                  {{ shop.name }}
                </p>
                <p class="text-sm text-muted break-words">
                  {{ shop.slug }} · {{ shop.owner ? t('platform.shops.owner', { username: shop.owner.username }) : t('platform.shops.noOwner') }}
                </p>
                <p class="text-xs text-muted">
                  {{ t('platform.shops.created', { date: formatDate(shop.createdAt) }) }}
                </p>
                <p
                  v-if="slips.data.value"
                  class="flex items-center gap-1 text-xs"
                  :class="!slipOf.get(shop.id) ? 'text-warning' : slipOf.get(shop.id)!.latest.number > slipOf.get(shop.id)!.number ? 'text-info' : 'text-muted'"
                  :data-testid="'shop-slip-' + shop.id"
                >
                  <UIcon
                    :name="!slipOf.get(shop.id) ? 'i-lucide-file-x' : slipOf.get(shop.id)!.latest.number > slipOf.get(shop.id)!.number ? 'i-lucide-sparkles' : 'i-lucide-file-check'"
                    class="size-3.5 shrink-0"
                  />
                  <template v-if="!slipOf.get(shop.id)">
                    {{ t('platform.shops.noSlip') }}
                  </template>
                  <template v-else>
                    {{ t('svgTemplates.option', { name: slipOf.get(shop.id)!.name, version: slipOf.get(shop.id)!.number }) }}<template v-if="slipOf.get(shop.id)!.latest.number > slipOf.get(shop.id)!.number"> · {{ t('platform.shops.slipNewer', { version: slipOf.get(shop.id)!.latest.number }) }}</template>
                  </template>
                </p>
              </div>
              <UBadge
                :label="t(`platform.status.${shop.status}`)"
                :color="shop.status === 'active' ? 'success' : 'warning'"
                variant="subtle"
                class="shrink-0"
              />
            </NuxtLink>
          </li>
        </ul>
        <div
          v-if="shops.data.value.total > pageSize"
          class="flex justify-center"
        >
          <UPagination
            v-model:page="page"
            :total="shops.data.value.total"
            :items-per-page="pageSize"
          />
        </div>
      </template>
    </template>
  </UDashboardPanel>
</template>
