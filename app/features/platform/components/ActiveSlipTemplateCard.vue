<script setup lang="ts">
/**
 * The shop's paper slip (D52): the template and version the owner fills, a newer version when one
 * is published, and Change template or version (also a rollback). Every change goes through the
 * sheet, which says what happens before it activates. How many of its items the owner has priced
 * (D56): a count, never the amounts.
 */
import type { PriceProgress } from '#shared/contracts/prices'
import type { ActiveSvgTemplate } from '#shared/contracts/svg-slip-template'
import { SvgShopTemplateSheet } from '~/features/svg-templates'
import ShopSection from './ShopSection.vue'

const props = defineProps<{ shopId: string, shopName: string }>()
const { t } = useI18n()
const { can } = useSession()
const active = useApiQuery(() => 'platform:active-slip-template:' + props.shopId, () => apiFetch<{ active: ActiveSvgTemplate | null }>('/platform/shops/' + props.shopId + '/slip-template'))
const prices = useApiQuery(() => 'platform:shop-prices:' + props.shopId, () => apiFetch<PriceProgress>('/platform/shops/' + props.shopId + '/prices'))
const canChange = computed(() => can('template:write') && can('shop:update'))
const current = computed(() => active.data.value?.active ?? null)
const newer = computed(() => current.value && current.value.latest.number > current.value.number ? current.value.latest : undefined)
const sheetOpen = ref(false)
const preselect = ref<string>()

function openSheet(versionId?: string) {
  preselect.value = versionId
  sheetOpen.value = true
}

function onActivated(next: ActiveSvgTemplate) {
  if (active.data.value) active.data.value = { active: next }
  // Another version can price other items.
  void prices.refresh()
}
</script>

<template>
  <ShopSection
    :title="t('svgTemplates.activeTitle')"
    :description="t('svgTemplates.activeHint')"
  >
    <PageLoadError
      v-if="active.error.value"
      :error="active.error.value"
      @retry="active.refresh()"
    />
    <USkeleton
      v-else-if="!active.data.value"
      class="h-10"
    />
    <template v-else>
      <div
        class="flex items-center gap-3"
        data-testid="active-slip-template"
      >
        <UAvatar
          :icon="current ? 'i-lucide-file-check' : 'i-lucide-file-x'"
          size="lg"
        />
        <div class="min-w-0 flex-1">
          <template v-if="current">
            <ULink
              :to="'/platform/slip-template/' + current.templateId + '?view=versions'"
              class="block truncate font-medium text-highlighted hover:underline"
            >
              {{ current.name }}
            </ULink>
            <p class="text-sm text-muted">
              {{ t('svgTemplates.versionLabel', { version: current.number }) }}
              <template v-if="prices.data.value?.needed">
                · <span data-testid="price-progress">{{ t('svgTemplates.shop.pricesSet', { set: prices.data.value.set, needed: prices.data.value.needed }) }}</span>
              </template>
            </p>
          </template>
          <template v-else>
            <p class="font-medium text-highlighted">
              {{ t('svgTemplates.notActiveTitle') }}
            </p>
            <p class="text-sm text-muted">
              {{ t('svgTemplates.notActive') }}
            </p>
          </template>
        </div>
        <UBadge
          :label="t(current ? 'svgTemplates.activeBadge' : 'svgTemplates.notActiveBadge')"
          :color="current ? 'success' : 'warning'"
          variant="subtle"
          class="shrink-0"
        />
      </div>

      <UAlert
        v-if="newer"
        color="info"
        variant="subtle"
        icon="i-lucide-sparkles"
        :title="t('svgTemplates.shop.newer', { version: newer.number })"
        :description="t('svgTemplates.shop.newerHint')"
        :actions="canChange ? [{ label: t('svgTemplates.shop.activateVersion', { version: newer.number }), color: 'info', variant: 'solid', onClick: () => openSheet(newer?.id) }] : undefined"
        data-testid="newer-slip-template"
      />

      <div
        v-if="canChange"
        class="border-t border-default pt-4"
      >
        <UButton
          :label="t(current ? 'svgTemplates.shop.change' : 'svgTemplates.shop.choose')"
          :icon="current ? 'i-lucide-replace' : 'i-lucide-plus'"
          :color="current ? 'neutral' : 'primary'"
          :variant="current ? 'outline' : 'solid'"
          data-testid="change-slip-template"
          @click="openSheet()"
        />
      </div>
    </template>

    <SvgShopTemplateSheet
      v-if="canChange"
      v-model:open="sheetOpen"
      :shop-id="shopId"
      :shop-name="shopName"
      :active="current"
      :preselect="preselect"
      @activated="onActivated"
      @conflict="active.refresh()"
    />
  </ShopSection>
</template>
