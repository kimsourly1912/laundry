<script setup lang="ts">
/**
 * Today's first-use checklist (D56): the shop's phone and its prices, until both are done. It blocks
 * nothing; each row links to the page that does it and only shows to a user with its statement.
 */
import { usePriceList } from '~/features/prices'
import { useShopSettings } from '../composables/useShopSettings'
import { setupChecklist } from '../utils/setup-checklist'
import type { SetupStep } from '../utils/setup-checklist'

const { t } = useI18n()
const { can } = useSession()
const canEditProfile = can('shop:update')
const canSetPrices = can('price:write')
const settings = useShopSettings()
const prices = usePriceList()

// Nothing until what the rows need has loaded, so a done list never flashes.
const steps = computed(() => {
  const profile = settings.data.value
  const list = prices.data.value
  if ((canEditProfile && !profile) || (canSetPrices && !list)) return []
  return setupChecklist({ phone: profile?.phone ?? null, items: list?.items ?? [], canEditProfile, canSetPrices })
})

function linkOf(step: SetupStep) {
  return step.id === 'phone'
    ? { label: t('shopProfile.setup.phone'), to: '/shop-profile' }
    : { label: t('shopProfile.setup.prices', { set: step.set, needed: step.needed }), to: '/prices' }
}
</script>

<template>
  <section
    v-if="steps.length"
    aria-labelledby="setup-checklist-title"
    class="space-y-2"
    data-testid="setup-checklist"
  >
    <h2
      id="setup-checklist-title"
      class="text-sm font-medium"
    >
      {{ t('shopProfile.setup.title') }}
    </h2>
    <ul class="divide-y divide-default rounded-md border border-default">
      <li
        v-for="step in steps"
        :key="step.id"
        :data-step="step.id"
      >
        <NuxtLink
          :to="linkOf(step).to"
          class="flex items-center gap-3 px-4 py-3 hover:bg-elevated/50 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <UIcon
            :name="step.done ? 'i-lucide-circle-check' : 'i-lucide-circle'"
            class="size-5 shrink-0"
            :class="step.done ? 'text-success' : 'text-muted'"
          />
          <span
            class="flex-1"
            :class="step.done ? 'text-muted line-through' : undefined"
          >{{ linkOf(step).label }}</span>
          <span
            v-if="step.done"
            class="sr-only"
          >{{ t('shopProfile.setup.done') }}</span>
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 text-muted rtl:rotate-180"
          />
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
