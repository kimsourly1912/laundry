<script setup lang="ts">
import { TodaySlipsPage } from '~/features/orders'

definePageMeta({ layout: 'shop', area: 'shop', permission: 'order:read', title: 'orders.today.title' })
</script>

<template>
  <TodaySlipsPage />
</template>
