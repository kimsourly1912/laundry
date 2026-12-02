<script setup lang="ts">
/**
 * More → Shop profile (D56): the owner keeps what every slip prints through the profile
 * placeholders. A settings page: one draft, saved whole at the version it opened with.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ShopSettings } from '#shared/contracts/shop-settings'
import type { ShopProfileForm } from '../schemas/shop-profile-form'
import { emptyShopProfileForm, shopProfileFormSchema, toShopProfileForm, toShopProfileRequest } from '../schemas/shop-profile-form'
import { useShopSettings } from '../composables/useShopSettings'
import ShopProfileFields from './ShopProfileFields.vue'

const { t } = useI18n()
const { load } = useSession()
const settings = useShopSettings()
const current = computed(() => settings.data.value)

const schema = computed(() => shopProfileFormSchema(t))
const state = ref<ShopProfileForm>(emptyShopProfileForm())
const baseline = ref('')
const form = useTemplateRef('form')
useFormErrorRecheck(form)
// The form follows the saved profile: when loaded, and after each save (its new version).
watch(current, (value) => {
  if (!value) return
  state.value = toShopProfileForm(value)
  baseline.value = JSON.stringify(state.value)
}, { immediate: true })
const dirty = computed(() => current.value != null && JSON.stringify(state.value) !== baseline.value)

const save = useMutation((body: ShopProfileForm) => apiFetch<ShopSettings>('/shop/settings', { method: 'PATCH', body: toShopProfileRequest(body, current.value!.version) }), {
  invalidate: ['shop-settings'],
  success: () => t('shopProfile.saved'),
})
useUnsavedChanges(() => dirty.value && !save.pending.value)
async function onSubmit(event: FormSubmitEvent<ShopProfileForm>) {
  // The shell shows the shop's name from the session.
  if ((await save.execute(event.data)).ok) await load()
}
const conflict = computed(() => save.error.value?.code === 'VERSION_CONFLICT')
</script>

<template>
  <UDashboardPanel id="shop-profile">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="t('shopProfile.title')"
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
        v-if="settings.error.value && !current"
        :error="settings.error.value"
        @retry="settings.refresh()"
      />
      <div
        v-else-if="!current"
        class="space-y-4"
      >
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-14 w-full"
        />
      </div>
      <UForm
        v-else
        id="shop-profile-form"
        ref="form"
        :schema="schema"
        :state="state"
        :validate-on="['input', 'change']"
        :disabled="save.pending.value"
        class="space-y-4"
        data-testid="shop-profile"
        @submit="onSubmit"
        @error="focusFirstError"
      >
        <UAlert
          v-if="conflict"
          color="warning"
          variant="subtle"
          icon="i-lucide-refresh-cw"
          :title="t('errors.code.VERSION_CONFLICT')"
          :actions="[{ label: t('common.actions.reload'), color: 'neutral', variant: 'outline', onClick: () => settings.refresh() }]"
        />
        <p class="text-sm text-muted">
          {{ t('shopProfile.description') }}
        </p>
        <ShopProfileFields v-model="state" />
      </UForm>
    </template>

    <template #footer>
      <BottomBar v-if="current">
        <UButton
          type="submit"
          form="shop-profile-form"
          :label="t('common.actions.save')"
          :loading="save.pending.value"
          :disabled="!dirty"
        />
      </BottomBar>
    </template>
  </UDashboardPanel>
</template>
