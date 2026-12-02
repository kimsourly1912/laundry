<script setup lang="ts">
import { ExchangeRatePage } from '~/features/platform'

definePageMeta({ layout: 'platform', area: 'platform', permission: 'rate:read', title: 'exchangeRate.title' })
</script>

<template>
  <ExchangeRatePage />
</template>
