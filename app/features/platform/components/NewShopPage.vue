<script setup lang="ts">
/**
 * New shop + owner (spec §4 task flow): saved together or not at all; then the shop's page, where the
 * platform sets up the shop's own paper slip (plan §3: Set up paper slip → Publish and assign).
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { PlatformShop } from '#shared/contracts/platform-shops'
import { MIN_PASSWORD_LENGTH } from '#shared/contracts/identity'
import type { NewShopForm } from '../schemas/shop-form'
import { emptyNewShopForm, newShopFormSchema, slugFromName, toCreateShopRequest } from '../schemas/shop-form'

const { t, te } = useI18n()
const schema = computed(() => newShopFormSchema(t))
const state = reactive<NewShopForm>(emptyNewShopForm())
const form = useTemplateRef('form')
useFormErrorRecheck(form)

// The short name follows the shop's name until it's typed by hand.
const slugEdited = ref(false)
watch(() => state.name, (name) => {
  if (!slugEdited.value) state.slug = slugFromName(name)
})

const create = useMutation((body: NewShopForm) => apiFetch<PlatformShop>('/platform/shops', { method: 'POST', body: toCreateShopRequest(body) }), {
  inline: true,
  invalidate: ['platform'],
  success: shop => t('platform.newShop.created', { shop: shop.name }),
})
const failure = computed(() => (create.error.value && !create.error.value.fieldErrors ? errorText(create.error.value, t, te) : undefined))

async function onSubmit(event: FormSubmitEvent<NewShopForm>) {
  const result = await create.execute(event.data)
  if (result.ok) {
    return navigateTo(`/platform/shops/${result.data.id}`)
  }
  // A taken username or short name: on its field, until that field changes.
  if (result.error.fieldErrors) {
    form.value?.setErrors(formErrors(result.error.fieldErrors).map(error => ({ ...error, message: te(`errors.code.${result.error.code}`) ? t(`errors.code.${result.error.code}`) : error.message })))
  }
}
</script>

<template>
  <UDashboardPanel id="platform-new-shop">
    <template #header>
      <UDashboardNavbar :toggle="false">
        <template #leading>
          <BackButton
            fallback="/platform/shops"
            :title="t('platform.newShop.title')"
          />
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <UForm
        ref="form"
        :schema="schema"
        :state="state"
        :validate-on="['input', 'change']"
        :disabled="create.pending.value"
        class="space-y-6"
        @submit="onSubmit"
        @error="focusFirstError"
      >
        <p class="text-sm text-muted">
          {{ t('platform.newShop.description') }}
        </p>
        <UAlert
          v-if="failure"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="failure"
          role="alert"
        />

        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon
                name="i-lucide-store"
                class="size-5 text-primary"
              />
              <h2 class="font-semibold text-highlighted">
                {{ t('platform.newShop.shopSection') }}
              </h2>
            </div>
          </template>
          <div class="space-y-4">
            <UFormField
              :label="t('platform.newShop.name')"
              name="name"
              required
            >
              <UInput
                v-model="state.name"
                class="w-full"
              />
            </UFormField>
            <UFormField
              :label="t('platform.newShop.slug')"
              :help="t('platform.newShop.slugHint')"
              name="slug"
              required
            >
              <UInput
                v-model="state.slug"
                autocapitalize="none"
                spellcheck="false"
                class="w-full"
                @update:model-value="slugEdited = true"
              />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon
                name="i-lucide-user-round"
                class="size-5 text-primary"
              />
              <h2 class="font-semibold text-highlighted">
                {{ t('platform.newShop.ownerSection') }}
              </h2>
            </div>
          </template>
          <div class="space-y-4">
            <UFormField
              :label="t('platform.newShop.ownerName')"
              name="owner.name"
              required
            >
              <UInput
                v-model="state.owner.name"
                class="w-full"
              />
            </UFormField>
            <UFormField
              :label="t('platform.newShop.username')"
              name="owner.username"
              required
            >
              <UInput
                v-model="state.owner.username"
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                class="w-full"
              />
            </UFormField>
            <UFormField
              :label="t('platform.newShop.password')"
              :hint="t('account.changePassword.hint', { min: MIN_PASSWORD_LENGTH })"
              name="owner.password"
              required
            >
              <TemporaryPasswordInput
                v-model="state.owner.password"
                class="w-full"
              />
            </UFormField>
          </div>
        </UCard>

        <div class="flex justify-end">
          <UButton
            type="submit"
            :label="t('platform.newShop.submit')"
            :loading="create.pending.value"
          />
        </div>
      </UForm>
    </template>
  </UDashboardPanel>
</template>
