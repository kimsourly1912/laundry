<script setup lang="ts">
/**
 * The shop's More (D27, D50): the account, appearance and contact support. The platform makes
 * every change to the slip and the shop's details (D44).
 */

definePageMeta({ layout: 'shop', area: 'shop', title: 'more.title' })

const { t } = useI18n()
const { supportUrl } = useRuntimeConfig().public
</script>

<template>
  <MorePage>
    <UCard v-if="supportUrl">
      <template #header>
        <div class="flex items-center gap-2">
          <UIcon
            name="i-lucide-life-buoy"
            class="size-5 text-primary"
          />
          <h2 class="font-semibold text-highlighted">
            {{ t('more.support') }}
          </h2>
        </div>
      </template>
      <div class="space-y-4">
        <p class="text-sm text-muted">
          {{ t('more.supportDescription') }}
        </p>
        <UButton
          :label="t('more.contactSupport')"
          icon="i-lucide-message-circle"
          :to="supportUrl"
          target="_blank"
          rel="noopener"
          external
        />
      </div>
    </UCard>
  </MorePage>
</template>
