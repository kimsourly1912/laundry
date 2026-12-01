<script setup lang="ts">
/**
 * One shop, as the platform sees it (spec §4 → settings pattern): its details (D44: name, phone,
 * address and currency, what its slips print; the owner can't change them), the owner
 * (reset password, sign out everywhere), suspend or resume. Each change sends the version shown.
 * Activate the published SVG that builds this shop's counter form.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { PlatformShopDetail } from '#shared/contracts/platform-shops'
import { MIN_PASSWORD_LENGTH } from '#shared/contracts/identity'
import { digitsOnly } from '#shared/contracts/phone'
import * as v from 'valibot'
import { CURRENCIES } from '#shared/contracts/shop-settings'
import type { ShopDetailsForm } from '../schemas/shop-form'
import { shopDetailsFormSchema, temporaryPasswordFormSchema, toShopDetailsForm, toShopDetailsRequest } from '../schemas/shop-form'
import ActiveSlipTemplateCard from './ActiveSlipTemplateCard.vue'
import ShopSection from './ShopSection.vue'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const { can } = useSession()
const shop = useApiQuery(() => `platform:shop:${props.id}`, () => apiFetch<PlatformShopDetail>(`/platform/shops/${props.id}`))
const current = computed(() => shop.data.value)
const missing = computed(() => shop.error.value?.kind === 'not_found')

// --- Details: one form, saved at the version it opened with ---
const detailsSchema = computed(() => shopDetailsFormSchema(t))
const detailsState = reactive<ShopDetailsForm>({ name: '', phone: '', address: '', currency: 'KHR' })
const detailsBaseline = ref('')
const detailsForm = useTemplateRef('detailsForm')
useFormErrorRecheck(detailsForm)
// The form follows the saved shop: when loaded, and after each change (its new version).
watch(current, (value) => {
  if (!value) return
  Object.assign(detailsState, toShopDetailsForm(value))
  detailsBaseline.value = JSON.stringify(detailsState)
}, { immediate: true })
const detailsDirty = computed(() => current.value != null && JSON.stringify(detailsState) !== detailsBaseline.value)
const saveDetails = useMutation((body: ShopDetailsForm) => apiFetch<PlatformShopDetail>(`/platform/shops/${props.id}`, { method: 'PATCH', body: toShopDetailsRequest(body, current.value!.version) }), {
  invalidate: ['platform'],
  success: () => t('platform.shop.details.saved'),
})
useUnsavedChanges(() => detailsDirty.value && !saveDetails.pending.value)
function onSaveDetails(event: FormSubmitEvent<ShopDetailsForm>) {
  return saveDetails.execute(event.data)
}
const currencies = computed(() => CURRENCIES.map(code => ({ label: t(`platform.shop.details.currencies.${code}`), value: code })))

// --- Owner: reset password ---
const resetSchema = computed(() => v.object({ password: temporaryPasswordFormSchema(t) }))
const resetState = reactive({ password: '' })
const resetForm = useTemplateRef('resetForm')
useFormErrorRecheck(resetForm)
const reset = useMutation((password: string) => apiFetch(`/platform/shops/${props.id}/owner/reset-password`, { method: 'POST', body: { password } }), {
  invalidate: ['platform'],
  success: () => t('platform.shop.passwordReset'),
})
async function onReset(event: FormSubmitEvent<{ password: string }>) {
  const result = await reset.execute(event.data.password)
  if (result.ok) {
    resetState.password = ''
    resetForm.value?.clear()
  }
}

// --- Owner: sign out everywhere, and suspend / resume: confirmed first ---
const confirming = ref<'revoke' | 'suspend' | null>(null)
const revoke = useMutation(() => apiFetch(`/platform/shops/${props.id}/owner/revoke-sessions`, { method: 'POST', body: {} }), {
  success: () => t('platform.shop.sessionsRevoked'),
})
const setStatus = useMutation((action: 'suspend' | 'resume') => apiFetch<PlatformShopDetail>(`/platform/shops/${props.id}/${action}`, { method: 'POST', body: { version: current.value!.version } }), {
  invalidate: ['platform'],
  success: shop => t(shop.status === 'suspended' ? 'platform.shop.suspended' : 'platform.shop.resumed'),
})
async function confirm() {
  const action = confirming.value
  const result = action === 'revoke' ? await revoke.execute(undefined) : await setStatus.execute('suspend')
  if (result.ok || result.error.kind === 'conflict') confirming.value = null
}
const confirmText = computed(() => (confirming.value === 'revoke' ? t('platform.shop.revokeSessionsConfirm') : t('platform.shop.suspendConfirm', { shop: current.value?.name })))
const confirmLabel = computed(() => (confirming.value === 'revoke' ? t('platform.shop.revokeSessions') : t('platform.shop.suspend')))
const conflict = computed(() => [saveDetails.error.value, setStatus.error.value].some(error => error?.code === 'VERSION_CONFLICT'))
</script>

<template>
  <UDashboardPanel id="platform-shop">
    <template #header>
      <UDashboardNavbar
        :toggle="false"
        :title="current?.name ?? t('platform.shop.title')"
      >
        <template #leading>
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            :aria-label="t('platform.shop.back')"
            to="/platform/shops"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <div class="space-y-6">
        <UEmpty
          v-if="missing"
          icon="i-lucide-store"
          :title="t('platform.shop.notFound')"
          :actions="[{ label: t('platform.shop.back'), color: 'neutral', variant: 'outline', to: '/platform/shops' }]"
        />
        <PageLoadError
          v-else-if="shop.error.value && !current"
          :error="shop.error.value"
          @retry="shop.refresh()"
        />
        <div
          v-else-if="!current"
          class="space-y-4"
        >
          <USkeleton
            v-for="n in 3"
            :key="n"
            class="h-32 w-full"
          />
        </div>
        <template v-else>
          <UAlert
            v-if="conflict"
            color="warning"
            variant="subtle"
            icon="i-lucide-refresh-cw"
            :title="t('errors.code.VERSION_CONFLICT')"
            :actions="[{ label: t('common.actions.reload'), color: 'neutral', variant: 'outline', onClick: () => shop.refresh() }]"
          />

          <div class="flex items-center gap-3 rounded-lg border border-default p-4">
            <UAvatar
              icon="i-lucide-store"
              size="lg"
            />
            <div class="min-w-0 flex-1">
              <h2 class="truncate text-base font-semibold text-highlighted">
                {{ current.name }}
              </h2>
              <p class="truncate text-sm text-muted">
                {{ current.slug }} · {{ t('platform.shops.created', { date: formatDate(current.createdAt) }) }}
              </p>
            </div>
            <UBadge
              :label="t(`platform.status.${current.status}`)"
              :color="current.status === 'active' ? 'success' : 'warning'"
              variant="subtle"
            />
          </div>

          <ShopSection
            :title="t('platform.shop.details.title')"
            :description="t('platform.shop.details.description')"
          >
            <UForm
              ref="detailsForm"
              :schema="detailsSchema"
              :state="detailsState"
              :validate-on="['input', 'change']"
              :disabled="saveDetails.pending.value || !can('shop:update')"
              class="space-y-4"
              data-testid="shop-details"
              @submit="onSaveDetails"
              @error="focusFirstError"
            >
              <UFormField
                :label="t('platform.newShop.name')"
                name="name"
                required
              >
                <UInput
                  v-model="detailsState.name"
                  class="w-full"
                />
              </UFormField>
              <div class="grid gap-4 sm:grid-cols-2">
                <UFormField
                  :label="t('platform.shop.details.phone')"
                  name="phone"
                >
                  <UInput
                    :model-value="detailsState.phone"
                    type="tel"
                    inputmode="numeric"
                    class="w-full"
                    @update:model-value="detailsState.phone = digitsOnly(String($event))"
                  />
                </UFormField>
                <UFormField
                  :label="t('platform.shop.details.currency')"
                  :help="t('platform.shop.details.currencyHelp')"
                  name="currency"
                >
                  <USelect
                    v-model="detailsState.currency"
                    :items="currencies"
                    class="w-full"
                  />
                </UFormField>
              </div>
              <UFormField
                :label="t('platform.shop.details.address')"
                name="address"
              >
                <UInput
                  v-model="detailsState.address"
                  class="w-full"
                />
              </UFormField>
              <div
                v-if="can('shop:update')"
                class="flex justify-end"
              >
                <UButton
                  type="submit"
                  :label="t('common.actions.save')"
                  :loading="saveDetails.pending.value"
                  :disabled="!detailsDirty"
                  class="w-full justify-center sm:w-auto"
                />
              </div>
            </UForm>
          </ShopSection>

          <ShopSection :title="t('platform.shop.owner')">
            <div
              v-if="current.owner"
              class="flex items-center gap-3"
            >
              <UAvatar
                icon="i-lucide-user-round"
                size="lg"
              />
              <div class="min-w-0 flex-1">
                <p class="truncate font-medium text-highlighted">
                  {{ current.owner.name }}
                </p>
                <p class="truncate text-sm text-muted">
                  {{ current.owner.username }}
                </p>
              </div>
              <UBadge
                v-if="current.owner.mustChangePassword"
                :label="t('platform.shop.temporaryPassword')"
                color="neutral"
                variant="subtle"
              />
            </div>
            <p
              v-else
              class="text-sm text-muted"
            >
              {{ t('platform.shops.noOwner') }}
            </p>
          </ShopSection>

          <ActiveSlipTemplateCard
            v-if="can('template:read')"
            :shop-id="current.id"
            :shop-name="current.name"
          />

          <ShopSection
            v-if="(current.owner && (can('owner:reset-password') || can('owner:revoke-sessions'))) || can('shop:suspend')"
            :title="t('platform.shop.access')"
            :description="t('platform.shop.accessDescription')"
            danger
          >
            <div
              v-if="current.owner && can('owner:reset-password')"
              class="space-y-3"
            >
              <p class="text-sm text-muted">
                {{ t('platform.shop.resetPasswordDescription') }}
              </p>
              <UForm
                ref="resetForm"
                :schema="resetSchema"
                :state="resetState"
                :validate-on="['input', 'change']"
                :disabled="reset.pending.value"
                class="flex flex-col gap-3 sm:flex-row sm:items-start"
                @submit="onReset"
                @error="focusFirstError"
              >
                <UFormField
                  :label="t('platform.newShop.password')"
                  :hint="t('account.changePassword.hint', { min: MIN_PASSWORD_LENGTH })"
                  name="password"
                  class="flex-1"
                >
                  <TemporaryPasswordInput
                    v-model="resetState.password"
                    class="w-full"
                  />
                </UFormField>
                <UButton
                  type="submit"
                  :label="t('platform.shop.resetPassword')"
                  :loading="reset.pending.value"
                  color="neutral"
                  variant="outline"
                  class="justify-center sm:mt-6"
                />
              </UForm>
            </div>

            <div
              v-if="current.owner && can('owner:revoke-sessions')"
              class="flex flex-col gap-3 border-default not-first:border-t not-first:pt-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p class="text-sm text-muted">
                {{ t('platform.shop.revokeSessionsDescription') }}
              </p>
              <UButton
                :label="t('platform.shop.revokeSessions')"
                icon="i-lucide-log-out"
                color="neutral"
                variant="outline"
                class="shrink-0 justify-center"
                @click="confirming = 'revoke'"
              />
            </div>

            <div
              v-if="can('shop:suspend')"
              class="flex flex-col gap-3 border-default not-first:border-t not-first:pt-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p class="text-sm text-muted">
                {{ current.status === 'active' ? t('platform.shop.suspendDescription') : t('platform.shop.resumeDescription') }}
              </p>
              <UButton
                v-if="current.status === 'active'"
                :label="t('platform.shop.suspend')"
                icon="i-lucide-pause"
                color="error"
                variant="outline"
                class="shrink-0 justify-center"
                @click="confirming = 'suspend'"
              />
              <UButton
                v-else
                :label="t('platform.shop.resume')"
                icon="i-lucide-play"
                :loading="setStatus.pending.value"
                class="shrink-0 justify-center"
                @click="setStatus.execute('resume')"
              />
            </div>
          </ShopSection>
        </template>
      </div>

      <UModal
        :open="confirming !== null"
        :title="confirmText"
        :dismissible="!revoke.pending.value && !setStatus.pending.value"
        @update:open="open => { if (!open) confirming = null }"
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton
              :label="t('common.actions.cancel')"
              color="neutral"
              variant="ghost"
              :disabled="revoke.pending.value || setStatus.pending.value"
              @click="confirming = null"
            />
            <UButton
              :label="confirmLabel"
              :color="confirming === 'suspend' ? 'error' : 'primary'"
              :loading="revoke.pending.value || setStatus.pending.value"
              @click="confirm()"
            />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
