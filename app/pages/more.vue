<script setup lang="ts">
/**
 * The shop's More (D27, D50): the owner's Shop profile (D56), the account, appearance and contact
 * support. The platform makes every change to the slip's design (D44).
 */

definePageMeta({ layout: 'shop', area: 'shop', title: 'more.title' })

const { t } = useI18n()
const { can } = useSession()
const { supportUrl } = useRuntimeConfig().public
const links = computed(() => (can('shop:update') ? [{ label: 'shopProfile.title', icon: 'i-lucide-store', to: '/shop-profile' }] : []))
</script>

<template>
  <MorePage :links="links">
    <UPageCard
      v-if="supportUrl"
      :title="t('more.support')"
      :description="t('more.supportDescription')"
      variant="subtle"
    >
      <div>
        <UButton
          :label="t('more.contactSupport')"
          icon="i-lucide-message-circle"
          :to="supportUrl"
          target="_blank"
          rel="noopener"
          external
        />
      </div>
    </UPageCard>
  </MorePage>
</template>
