<script setup lang="ts">
/**
 * The shop's More (D27, D50): Paper slips, the account, appearance and contact support. The
 * platform makes every change to the slip and the shop's details (D44).
 */
import { paperSlipsNavigation } from '~/features/orders'

definePageMeta({ layout: 'shop', area: 'shop', title: 'more.title' })

const { t } = useI18n()
const { supportUrl } = useRuntimeConfig().public
</script>

<template>
  <MorePage :links="paperSlipsNavigation">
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
