<script setup lang="ts">
/**
 * More → Exchange rate (D59): the one rate every shop uses. Prices and slips are in dollars; the
 * rate only works out a total's riel figure. A settings page: saved at the version it opened with.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ExchangeRate } from '#shared/contracts/exchange-rate'
import type { ExchangeRateForm } from '../schemas/exchange-rate-form'
import { exchangeRateFormSchema, toExchangeRateForm, toExchangeRateRequest } from '../schemas/exchange-rate-form'

const { t } = useI18n()
const { can } = useSession()
const editable = can('rate:update')
const saved = useApiQuery('platform:exchange-rate', () => apiFetch<ExchangeRate>('/platform/exchange-rate'))
const current = computed(() => saved.data.value)

const schema = computed(() => exchangeRateFormSchema(t))
const state = ref<ExchangeRateForm>(toExchangeRateForm(null))
const baseline = ref('')
const form = useTemplateRef('form')
useFormErrorRecheck(form)
// The form follows the saved rate: when loaded, and after each save (its new version).
watch(current, (value) => {
  if (!value) return
  state.value = toExchangeRateForm(value.rate)
  baseline.value = state.value.rate
}, { immediate: true })
const dirty = computed(() => current.value != null && state.value.rate.replace(/\D/g, '') !== baseline.value)

/** The rate groups its thousands as it's typed (`4,100`); the form holds the digits. */
const rateText = computed({
  get: () => state.value.rate.replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  set: (text: string) => {
    state.value.rate = text.replace(/\D/g, '')
  },
})
/** Digits only: a letter never reaches the field (a pasted `4,100` still does). */
function digitsOnlyInput(event: InputEvent) {
  if (event.data && !/^[\d,\s]+$/.test(event.data)) event.preventDefault()
}

const save = useMutation((body: ExchangeRateForm) => apiFetch<ExchangeRate>('/platform/exchange-rate', { method: 'PUT', body: toExchangeRateRequest(body, current.value!.version) }), {
  invalidate: ['platform'],
  success: () => t('exchangeRate.saved'),
})
useUnsavedChanges(() => dirty.value && !save.pending.value)
async function onSubmit(event: FormSubmitEvent<ExchangeRateForm>) {
  await save.execute(event.data)
}
const conflict = computed(() => save.error.value?.code === 'VERSION_CONFLICT')
</script>

<template>
  <UDashboardPanel id="platform-exchange-rate">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <BackButton
            to="/platform/more"
            :title="t('exchangeRate.title')"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <PageLoadError
        v-if="saved.error.value && !current"
        :error="saved.error.value"
        @retry="saved.refresh()"
      />
      <USkeleton
        v-else-if="!current"
        class="h-32 w-full"
      />
      <UForm
        v-else
        id="exchange-rate-form"
        ref="form"
        :schema="schema"
        :state="state"
        :validate-on="['input', 'change']"
        :disabled="save.pending.value || !editable"
        class="space-y-4"
        data-testid="exchange-rate"
        @submit="onSubmit"
        @error="focusFirstError"
      >
        <UAlert
          v-if="conflict"
          color="warning"
          variant="subtle"
          icon="i-lucide-refresh-cw"
          :title="t('errors.code.VERSION_CONFLICT')"
          :actions="[{ label: t('common.actions.reload'), color: 'neutral', variant: 'outline', onClick: () => saved.refresh() }]"
        />
        <UCard :ui="{ root: 'bg-elevated/50', body: 'space-y-4' }">
          <UFormField
            :label="t('exchangeRate.label')"
            :help="t('exchangeRate.help')"
            name="rate"
          >
            <UInput
              v-model="rateText"
              inputmode="numeric"
              maxlength="6"
              :placeholder="t('exchangeRate.placeholder')"
              autocomplete="off"
              class="w-full tabular-nums"
              :ui="{ base: 'ps-12!' }"
              @beforeinput="digitsOnlyInput"
            >
              <template #leading>
                <span class="text-muted">{{ t('exchangeRate.leading') }}</span>
              </template>
              <template #trailing>
                <span class="text-lg leading-none text-muted">៛</span>
              </template>
            </UInput>
          </UFormField>
        </UCard>
      </UForm>
    </template>

    <template #footer>
      <BottomBar v-if="current && editable">
        <UButton
          type="submit"
          form="exchange-rate-form"
          :label="t('common.actions.save')"
          :loading="save.pending.value"
          :disabled="!dirty"
        />
      </BottomBar>
    </template>
  </UDashboardPanel>
</template>
