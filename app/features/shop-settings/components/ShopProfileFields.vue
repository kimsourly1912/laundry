<script setup lang="ts">
/**
 * The shop profile's fields (D56), inside the page's `UForm`: the owner's Shop profile and the
 * platform's Shop details. Each one prints on the slip through its placeholder.
 */
import { digitsOnly } from '#shared/contracts/phone'
import { SHOP_PHONE_MAX } from '#shared/contracts/shop-settings'
import type { ShopProfileForm } from '../schemas/shop-profile-form'

const profile = defineModel<ShopProfileForm>({ required: true })
const { t } = useI18n()
/**
 * A phone takes digits only: a letter is blocked before it shows. Spaces get through so a pasted
 * `012 345 678` still lands, and `digitsOnly` drops them.
 */
function phoneInput(event: InputEvent) {
  if (event.data && !/^[\d\s]+$/.test(event.data)) event.preventDefault()
}
</script>

<template>
  <div class="space-y-8">
    <UCard
      data-testid="shop-profile-shop"
      :ui="{ root: 'bg-elevated/50', header: 'bg-elevated/60', body: 'space-y-4' }"
    >
      <template #header>
        <h2 class="flex items-center gap-2 text-sm font-semibold text-highlighted">
          <UIcon
            name="i-lucide-store"
            class="size-5"
          />
          {{ t('shopProfile.sections.shop') }}
        </h2>
      </template>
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
      <div class="grid gap-4 @sm:grid-cols-2">
        <UFormField
          :label="t('shopProfile.phone')"
          name="phone"
        >
          <UInput
            :model-value="profile.phone"
            type="tel"
            inputmode="numeric"
            :maxlength="SHOP_PHONE_MAX"
            class="w-full"
            @beforeinput="phoneInput"
            @update:model-value="profile.phone = digitsOnly(String($event)).slice(0, SHOP_PHONE_MAX)"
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
            :maxlength="SHOP_PHONE_MAX"
            class="w-full"
            @beforeinput="phoneInput"
            @update:model-value="profile.phone2 = digitsOnly(String($event)).slice(0, SHOP_PHONE_MAX)"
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
    </UCard>

    <UCard
      data-testid="shop-profile-slip"
      :ui="{ root: 'bg-elevated/50', header: 'bg-elevated/60', body: 'space-y-4' }"
    >
      <template #header>
        <h2 class="flex items-center gap-2 text-sm font-semibold text-highlighted">
          <UIcon
            name="i-lucide-receipt-text"
            class="size-5"
          />
          {{ t('shopProfile.sections.slip') }}
        </h2>
      </template>
      <UFormField
        :label="t('shopProfile.note')"
        :help="t('shopProfile.noteHelp')"
        name="note"
      >
        <UTextarea
          v-model="profile.note"
          :rows="3"
          autoresize
          class="w-full"
        />
      </UFormField>
    </UCard>
  </div>
</template>
