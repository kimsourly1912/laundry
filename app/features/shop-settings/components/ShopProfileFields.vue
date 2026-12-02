<script setup lang="ts">
/**
 * The shop profile's fields (D56), inside the page's `UForm`: the owner's Shop profile and the
 * platform's Shop details. Each one prints on the slip through its placeholder.
 */
import { digitsOnly } from '#shared/contracts/phone'
import { CURRENCIES } from '#shared/contracts/shop-settings'
import type { ShopProfileForm } from '../schemas/shop-profile-form'

const profile = defineModel<ShopProfileForm>({ required: true })
const { t } = useI18n()
const currencies = computed(() => CURRENCIES.map(code => ({ label: t(`shopProfile.currencies.${code}`), value: code })))
</script>

<template>
  <UFormField
    :label="t('shopProfile.name')"
    name="name"
    required
  >
    <UInput
      v-model="profile.name"
      class="w-full"
    />
  </UFormField>
  <div class="grid gap-4 sm:grid-cols-2">
    <UFormField
      :label="t('shopProfile.phone')"
      name="phone"
    >
      <UInput
        :model-value="profile.phone"
        type="tel"
        inputmode="numeric"
        class="w-full"
        @update:model-value="profile.phone = digitsOnly(String($event))"
      />
    </UFormField>
    <UFormField
      :label="t('shopProfile.phone2')"
      name="phone2"
    >
      <UInput
        :model-value="profile.phone2"
        type="tel"
        inputmode="numeric"
        class="w-full"
        @update:model-value="profile.phone2 = digitsOnly(String($event))"
      />
    </UFormField>
  </div>
  <UFormField
    :label="t('shopProfile.address')"
    name="address"
  >
    <UInput
      v-model="profile.address"
      class="w-full"
    />
  </UFormField>
  <UFormField
    :label="t('shopProfile.contact')"
    :help="t('shopProfile.contactHelp')"
    name="contact"
  >
    <UInput
      v-model="profile.contact"
      class="w-full"
    />
  </UFormField>
  <UFormField
    :label="t('shopProfile.note')"
    :help="t('shopProfile.noteHelp')"
    name="note"
  >
    <UTextarea
      v-model="profile.note"
      :rows="2"
      autoresize
      class="w-full"
    />
  </UFormField>
  <UFormField
    :label="t('shopProfile.currency')"
    :help="t('shopProfile.currencyHelp')"
    name="currency"
  >
    <USelect
      v-model="profile.currency"
      :items="currencies"
      class="w-full sm:w-64"
    />
  </UFormField>
  <UFormField
    :label="t('shopProfile.rate')"
    :help="t('shopProfile.rateHelp')"
    name="exchangeRate"
  >
    <UInput
      v-model="profile.exchangeRate"
      inputmode="numeric"
      :placeholder="t('shopProfile.ratePlaceholder')"
      autocomplete="off"
      class="w-full tabular-nums sm:w-64"
    >
      <template #leading>
        <span class="text-muted">{{ t('shopProfile.rateLeading') }}</span>
      </template>
      <template #trailing>
        <span class="text-muted">៛</span>
      </template>
    </UInput>
  </UFormField>
</template>
