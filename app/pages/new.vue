<script setup lang="ts">
import { FillSlipPage } from '~/features/orders'

definePageMeta({ layout: 'shop', area: 'shop', permission: 'order:create', title: 'orders.new.title', tabs: false })
const route = useRoute()
</script>

<template>
  <FillSlipPage :key="String(route.query.replace ?? '')" />
</template>
