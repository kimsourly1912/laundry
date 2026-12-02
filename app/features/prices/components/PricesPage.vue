<script setup lang="ts">
/**
 * More → Prices (D56): the owner types a price for each item the active slip can price; the counter
 * adds them up into the slip's total. A settings page: one draft, the changed rows saved together,
 * each at the version it opened with. Blank is no price: that item is left out of the total.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { PriceList, PriceUnit } from '#shared/contracts/prices'
import { usePriceList } from '../composables/usePriceList'
import type { PricesForm } from '../schemas/prices-form'
import { pricesFormSchema, toPricesForm, toSavePricesRequest } from '../schemas/prices-form'

const { t } = useI18n()
const prices = usePriceList()
const current = computed(() => prices.data.value)

const schema = computed(() => pricesFormSchema(t, current.value?.currency ?? 'KHR'))
const state = ref<PricesForm>({})
const baseline = ref('')
const form = useTemplateRef('form')
useFormErrorRecheck(form)
// The form follows the saved list: when loaded, and after each save (the new versions).
watch(current, (value) => {
  if (!value) return
  state.value = toPricesForm(value)
  baseline.value = JSON.stringify(state.value)
}, { immediate: true })
const dirty = computed(() => current.value != null && JSON.stringify(state.value) !== baseline.value)
const missing = computed(() => current.value?.items.filter(item => item.amount === null).length ?? 0)

const save = useMutation((body: PricesForm) => {
  const request = toSavePricesRequest(body, current.value!)
  return request ? apiFetch<PriceList>('/shop/prices', { method: 'PUT', body: request }) : Promise.resolve(current.value!)
}, {
  invalidate: ['prices'],
  success: () => t('prices.saved'),
})
useUnsavedChanges(() => dirty.value && !save.pending.value)
function onSubmit(event: FormSubmitEvent<PricesForm>) {
  return save.execute(event.data)
}
const conflict = computed(() => save.error.value?.code === 'VERSION_CONFLICT')

const unitLabel = (unit: PriceUnit) => t(`prices.units.${unit}`)
const symbol = computed(() => (current.value?.currency === 'USD' ? '$' : '៛'))
</script>

<template>
  <UDashboardPanel id="prices">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('prices.title')"
      >
        <template #leading>
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            to="/more"
            :aria-label="t('common.actions.back')"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <PageLoadError
        v-if="prices.error.value && !current"
        :error="prices.error.value"
        @retry="prices.refresh()"
      />
      <div
        v-else-if="!current"
        class="space-y-4"
      >
        <USkeleton
          v-for="n in 5"
          :key="n"
          class="h-12 w-full"
        />
      </div>
      <UEmpty
        v-else-if="!current.items.length"
        icon="i-lucide-tag"
        :title="t('prices.noSlip')"
        :description="t('prices.noSlipDescription')"
      />
      <UForm
        v-else
        id="prices-form"
        ref="form"
        :schema="schema"
        :state="state"
        :validate-on="['input', 'change']"
        :disabled="save.pending.value"
        class="space-y-4"
        data-testid="prices"
        @submit="onSubmit"
        @error="focusFirstError"
      >
        <UAlert
          v-if="conflict"
          color="warning"
          variant="subtle"
          icon="i-lucide-refresh-cw"
          :title="t('errors.code.VERSION_CONFLICT')"
          :actions="[{ label: t('common.actions.reload'), color: 'neutral', variant: 'outline', onClick: () => prices.refresh() }]"
        />
        <p class="text-sm text-muted">
          {{ missing ? t('prices.missing', { count: missing }) : t('prices.description') }}
        </p>
        <ul class="divide-y divide-default rounded-md border border-default">
          <li
            v-for="item in current.items"
            :key="item.key"
            class="px-4 py-3"
          >
            <UFormField
              :name="item.key"
              :label="item.label"
              :description="unitLabel(item.unit)"
              orientation="horizontal"
              :ui="{ container: 'w-36 shrink-0' }"
            >
              <UInput
                v-model="state[item.key]"
                :inputmode="current.currency === 'KHR' ? 'numeric' : 'decimal'"
                :placeholder="t('prices.none')"
                autocomplete="off"
                class="w-full tabular-nums"
              >
                <template #trailing>
                  <span class="text-muted">{{ symbol }}</span>
                </template>
              </UInput>
            </UFormField>
          </li>
        </ul>
      </UForm>
    </template>

    <template #footer>
      <BottomBar v-if="current?.items.length">
        <UButton
          type="submit"
          form="prices-form"
          :label="t('common.actions.save')"
          :loading="save.pending.value"
          :disabled="!dirty"
        />
      </BottomBar>
    </template>
  </UDashboardPanel>
</template>
